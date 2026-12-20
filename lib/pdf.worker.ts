// pdf.js parses PDFs in this worker so the page stays responsive.
// Importing the bundle is enough: it starts listening for messages on load.
import "pdfjs-dist/legacy/build/pdf.worker.min.mjs"
