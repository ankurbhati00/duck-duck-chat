"use client"

import { toast } from "sonner"
import { v4 as uuidv4 } from "uuid"
import { create } from "zustand"

import { deleteDocument, deleteSavedChat, fetchChats, fetchDocuments, fetchUsage, indexDocument, streamAnswer } from "@/lib/api"
import { pickFiles } from "@/lib/file-picker"
import { formatBytes, kindOf, MAX_FILE_BYTES } from "@/lib/files"
import { buildPreview, releaseFileUrls } from "@/lib/preview"
import { useModelStore } from "@/lib/stores/model-store"
import type { Chat, ChatMessage, LibraryDoc, SavedDocument, Source, UsageSummary } from "@/lib/types"
import { chatTitle } from "@/lib/utils"

/** Where new files go: the message being written, or straight into the library. */
export type Destination = "composer" | "library"

type ChatState = {
  /** Every file that can be searched: sent attachments plus files added from the sidebar. */
  docs: LibraryDoc[]
  /** Files attached to the message that hasn't been sent yet. */
  attachments: LibraryDoc[]
  chats: Chat[]
  activeChatId: string | null
  /** True once loadSaved has run. Until then the address bar names the chat to reopen. */
  loaded: boolean
  draft: string
  /** The reply being streamed, if any. */
  answering: { chatId: string; messageId: string } | null
  /** What's left of the person's questions and uploads, once loaded. */
  usage: UsageSummary | null
  /** The biggest file the signed-in person may upload. Set by ChatApp. */
  maxFileBytes: number
  /** The previewed file stays set while the dialog animates closed. `page` is where a PDF opens. */
  preview: { doc: LibraryDoc | null; open: boolean; page?: number }
}

type ChatActions = {
  setDraft: (draft: string) => void
  /** Validates files, adds them, then builds previews and indexes them. */
  addFiles: (files: File[], destination: Destination) => void
  /** Opens the system file picker. Call from a click handler. */
  chooseFiles: (destination: Destination) => void
  removeAttachment: (id: string) => void
  removeDoc: (id: string) => void
  send: () => Promise<void>
  stop: () => void
  newChat: () => void
  selectChat: (id: string) => void
  deleteChat: (id: string) => void
  openFile: (doc: LibraryDoc) => void
  /** Opens the file a citation points to, at its page. */
  openSource: (source: Source) => void
  setPreviewOpen: (open: boolean) => void
  /** Reloads `usage`. Called on start and after every question or upload. */
  refreshUsage: () => Promise<void>
  /** Loads the person's stored files and saved chats, and reopens the chat in the address bar. Called on start. */
  loadSaved: () => Promise<void>
  /**
   * Forgets everything about the signed-in person. Called when ChatApp
   * unmounts (signing out, or a guest leaving to sign up), since signing in
   * again is a client-side navigation that keeps this store.
   */
  reset: () => void
}

export type ChatStore = ChatState & ChatActions

/** Aborts the reply being streamed. Not state: nothing renders from it. */
let controller: AbortController | null = null

/** Files removed while still uploading: deleted from the server once their upload finishes. */
const removedWhileReading = new Set<string>()

/** Bumped by reset, so replies to an earlier account's requests are dropped. */
let generation = 0

/** Deletes a file on the server, so answers stop using it. Failures are only reported. */
function forget(doc: LibraryDoc) {
  if (doc.status === "reading") {
    removedWhileReading.add(doc.id)
    return
  }
  if (doc.status !== "ready") return
  deleteDocument(doc.id).catch(() => toast.error(`Couldn't remove ${doc.name}`, { description: "Try again in a moment." }))
}

/**
 * A stored file from an earlier visit. The browser no longer has it, so its
 * preview is the text the server read, or the original for the demo's samples.
 */
function savedToLibrary(saved: SavedDocument): LibraryDoc {
  return {
    id: saved.id,
    name: saved.name,
    size: saved.size,
    kind: saved.kind,
    url: saved.url ?? undefined,
    status: "ready",
    preview: saved.pageCount ? { meta: `${saved.pageCount} page${saved.pageCount === 1 ? "" : "s"}` } : undefined,
  }
}

const NO_MESSAGES: ChatMessage[] = []

/** The query parameter holding the open chat (/?chat=…), so a reload lands on it. */
export const CHAT_PARAM = "chat"

/** The file of a document just added in this browser; those always have one. */
function file(doc: LibraryDoc) {
  return doc.file as File
}

const INITIAL_STATE: ChatState = {
  docs: [],
  attachments: [],
  chats: [],
  activeChatId: null,
  loaded: false,
  draft: "",
  answering: null,
  usage: null,
  maxFileBytes: MAX_FILE_BYTES,
  preview: { doc: null, open: false },
}

export const useChatStore = create<ChatStore>()((set, get) => {
  function updateMessage(chatId: string, messageId: string, change: (m: ChatMessage) => ChatMessage) {
    set((s) => ({
      chats: s.chats.map((chat) =>
        chat.id !== chatId
          ? chat
          : { ...chat, messages: chat.messages.map((m) => (m.id === messageId ? change(m) : m)) }
      ),
    }))
  }

  /** Updates a file wherever it appears: library, composer, or a sent message. */
  function patchDoc(id: string, patch: Partial<LibraryDoc>) {
    const apply = (d: LibraryDoc) => (d.id === id ? { ...d, ...patch } : d)
    set((s) => ({
      docs: s.docs.map(apply),
      attachments: s.attachments.map(apply),
      chats: s.chats.map((chat) =>
        chat.messages.some((m) => m.attachments?.some((a) => a.id === id))
          ? {
              ...chat,
              messages: chat.messages.map((m) =>
                m.attachments ? { ...m, attachments: m.attachments.map(apply) } : m
              ),
            }
          : chat
      ),
    }))
  }

  return {
    ...INITIAL_STATE,

    setDraft: (draft) => set({ draft }),
    refreshUsage: () => {
      const started = generation
      return fetchUsage().then(
        (usage) => {
          if (started === generation) set({ usage })
        },
        () => {} // Keep showing the last count.
      )
    },
    loadSaved: async () => {
      const started = generation
      const [savedDocs, savedChats] = await Promise.all([
        fetchDocuments().catch(() => null),
        fetchChats().catch(() => null),
      ])
      if (started !== generation) return
      if (!savedDocs || !savedChats) {
        toast.error("Couldn't load your saved files and chats", { description: "Reload the page to try again." })
      }
      set((s) => {
        const knownDocs = new Set([...s.docs, ...s.attachments].map((d) => d.id))
        const docs = [...(savedDocs ?? []).filter((d) => !knownDocs.has(d.id)).map(savedToLibrary), ...s.docs]
        // Files sent in a saved chat open like their copy in the library, which knows more (a sample's original, page count).
        const library = new Map(docs.map((d) => [d.id, d]))
        const withLibraryFiles = (m: ChatMessage) =>
          m.attachments ? { ...m, attachments: m.attachments.map((a) => library.get(a.id) ?? a) } : m
        // Chats started before loading finished stay on top.
        const knownChats = new Set(s.chats.map((c) => c.id))
        const loaded = (savedChats ?? [])
          .filter((c) => !knownChats.has(c.id))
          .map((c) => ({ ...c, messages: c.messages.map(withLibraryFiles) }))
        const chats = [...s.chats, ...loaded]
        // Reopen the chat in the address bar, unless one was started meanwhile.
        // If loading failed, keep it so a reload can try again.
        const wanted = s.activeChatId ?? new URLSearchParams(window.location.search).get(CHAT_PARAM)
        const activeChatId = !savedChats || chats.some((c) => c.id === wanted) ? wanted : null
        return { docs, chats, activeChatId, loaded: true }
      })
    },
    reset: () => {
      generation += 1
      controller?.abort()
      const { docs, attachments } = get()
      for (const doc of [...docs, ...attachments]) releaseFileUrls(doc)
      set(INITIAL_STATE)
    },
    setPreviewOpen: (open) => set((s) => ({ preview: { ...s.preview, open } })),
    openFile: (doc) => set({ preview: { doc, open: true } }),

    openSource: (source) => {
      const { docs, chats } = get()
      const doc =
        docs.find((d) => d.id === source.docId) ??
        chats.flatMap((c) => c.messages.flatMap((m) => m.attachments ?? [])).find((d) => d.id === source.docId)
      if (doc) set({ preview: { doc, open: true, page: source.page } })
      else toast("That file was removed from your documents")
    },

    addFiles: (files, destination) => {
      const { docs, attachments, maxFileBytes } = get()
      const added: LibraryDoc[] = []
      for (const file of files) {
        const kind = kindOf(file)
        if (!kind) {
          toast.error(`${file.name} can't be added`, {
            description: "Use a PDF, Word (.docx, .doc) or text (.txt, .md) file.",
          })
          continue
        }
        if (file.size > maxFileBytes) {
          toast.error(`${file.name} is over ${formatBytes(maxFileBytes)}`, {
            description: "Split it into smaller files and add those.",
          })
          continue
        }
        const duplicate = [...docs, ...attachments, ...added].some(
          (d) => d.name === file.name && d.size === file.size
        )
        if (duplicate) {
          toast(`${file.name} is already added`)
          continue
        }
        added.push({
          id: uuidv4(),
          name: file.name,
          size: file.size,
          kind,
          status: "reading",
          file,
          url: URL.createObjectURL(file),
        })
      }
      if (added.length === 0) return

      if (destination === "composer") {
        set((s) => ({ attachments: [...s.attachments, ...added] }))
      } else {
        set((s) => ({ docs: [...s.docs, ...added] }))
        toast.success(added.length === 1 ? `Added ${added[0].name}` : `Added ${added.length} documents`)
      }

      for (const doc of added) {
        buildPreview(file(doc), doc.kind).then((preview) => patchDoc(doc.id, { preview }))
        indexDocument(doc).then(
          () => {
            if (removedWhileReading.delete(doc.id)) void deleteDocument(doc.id).catch(() => {})
            else patchDoc(doc.id, { status: "ready" })
          },
          (error: unknown) => {
            if (removedWhileReading.delete(doc.id)) return
            const message = error instanceof Error ? error.message : "Couldn't add this file"
            patchDoc(doc.id, { status: "error", error: message })
            toast.error(`Couldn't add ${doc.name}`, { description: message })
          }
        ).finally(() => get().refreshUsage())
      }
    },

    chooseFiles: (destination) => pickFiles((files) => get().addFiles(files, destination)),

    removeAttachment: (id) => {
      const doc = get().attachments.find((d) => d.id === id)
      if (doc) {
        releaseFileUrls(doc)
        // It was uploaded as soon as it was attached, so it's stored on the server too.
        forget(doc)
      }
      set((s) => ({ attachments: s.attachments.filter((d) => d.id !== id) }))
    },

    removeDoc: (id) => {
      const doc = get().docs.find((d) => d.id === id)
      if (doc) forget(doc)
      set((s) => ({ docs: s.docs.filter((d) => d.id !== id) }))
    },

    newChat: () => set({ activeChatId: null, draft: "" }),
    selectChat: (activeChatId) => set({ activeChatId }),

    deleteChat: (id) => {
      if (get().answering?.chatId === id) controller?.abort()
      set((s) => ({
        chats: s.chats.filter((c) => c.id !== id),
        activeChatId: s.activeChatId === id ? null : s.activeChatId,
      }))
      deleteSavedChat(id).catch(() => toast.error("Couldn't delete this chat", { description: "It may come back when you reload." }))
    },

    stop: () => controller?.abort(),

    send: async () => {
      const { draft, answering, attachments, docs, chats, activeChatId } = get()
      const question = draft.trim()
      const filesReady = attachments.every((d) => d.status === "ready")
      if (!question || answering || !filesReady) return

      const activeChat = chats.find((c) => c.id === activeChatId)
      const chatId = activeChat?.id ?? uuidv4()
      const userMessage: ChatMessage = {
        id: uuidv4(),
        role: "user",
        content: question,
        attachments: attachments.length ? attachments : undefined,
      }
      const reply: ChatMessage = { id: uuidv4(), role: "assistant", content: "", status: "searching" }
      // Sent files join the library so later questions can search them too.
      const library = [...docs, ...attachments]

      controller = new AbortController()
      const { signal } = controller
      set((s) => ({
        chats: activeChat
          ? s.chats.map((c) => (c.id === chatId ? { ...c, messages: [...c.messages, userMessage, reply] } : c))
          : [
              { id: chatId, title: chatTitle(question), createdAt: Date.now(), messages: [userMessage, reply] },
              ...s.chats,
            ],
        activeChatId: chatId,
        docs: library,
        attachments: [],
        draft: "",
        answering: { chatId, messageId: reply.id },
      }))

      try {
        const stream = streamAnswer(
          {
            chatId,
            question,
            attachmentIds: attachments.map((d) => d.id),
            model: useModelStore.getState().model,
          },
          signal
        )
        for await (const event of stream) {
          if (event.type === "sources") {
            updateMessage(chatId, reply.id, (m) => ({ ...m, sources: event.sources, status: "streaming" }))
          } else {
            updateMessage(chatId, reply.id, (m) => ({ ...m, content: m.content + event.text, status: "streaming" }))
          }
        }
        updateMessage(chatId, reply.id, (m) => ({ ...m, status: "done" }))
      } catch (error) {
        if (signal.aborted) {
          updateMessage(chatId, reply.id, (m) => ({ ...m, status: "stopped" }))
        } else {
          const detail = error instanceof Error ? error.message : undefined
          updateMessage(chatId, reply.id, (m) => ({ ...m, status: "error", error: detail }))
        }
      } finally {
        controller = null
        set({ answering: null })
        void get().refreshUsage()
      }
    },
  }
})

export const selectActiveChat = (s: ChatStore) => s.chats.find((c) => c.id === s.activeChatId) ?? null
export const selectMessages = (s: ChatStore) => selectActiveChat(s)?.messages ?? NO_MESSAGES
export const selectReadyDocCount = (s: ChatStore) => s.docs.filter((d) => d.status === "ready").length
