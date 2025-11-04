import { describe, it, expect, beforeEach, vi } from 'vitest'
import { __setPdfJsForTest, convertPdfToImage } from '../app/lib/pdf2img'

// Minimal mock for URL.createObjectURL
if (!(globalThis as any).URL) {
  ;(globalThis as any).URL = {} as any
}
;(globalThis as any).URL.createObjectURL = (blob: any) => 'blob:mock-url'

// Polyfill File for Node environments if missing
if (typeof (globalThis as any).File === 'undefined') {
  class PolyfillFile extends Blob {
    name: string
    lastModified: number
    constructor(parts: any[], name: string, options: any = {}) {
      super(parts, options)
      this.name = name
      this.lastModified = options?.lastModified ?? Date.now()
    }
  }
  ;(globalThis as any).File = PolyfillFile as any
}

// Save original document.createElement to restore if needed
const originalCreateElement = globalThis.document.createElement.bind(globalThis.document)

function makeCanvas({ toBlobReturnsNull = false }: { toBlobReturnsNull?: boolean } = {}) {
  const canvas: any = {
    width: 0,
    height: 0,
    getContext: vi.fn().mockReturnValue({
      imageSmoothingEnabled: true,
      imageSmoothingQuality: 'high',
    }),
    toBlob: vi.fn((cb: any) => cb(toBlobReturnsNull ? null : new Blob([new Uint8Array([1, 2, 3])], { type: 'image/png' }))),
    toDataURL: vi.fn(() => 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABAAAAAAAfFcSJAAAAC0lEQVR4nGNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=')
  }
  return canvas
}

function installCanvasMock(opts?: { toBlobReturnsNull?: boolean }) {
  const canvas = makeCanvas(opts)
  vi.spyOn(globalThis.document, 'createElement').mockImplementation((tagName: string) => {
    if (tagName.toLowerCase() === 'canvas') return canvas as any
    return originalCreateElement(tagName)
  })
  return canvas
}

function installPdfJsMock() {
  const mockLib: any = {
    GlobalWorkerOptions: {},
    getDocument: (_opts: any) => ({
      promise: Promise.resolve({
        getPage: async (_n: number) => ({
          getViewport: ({ scale }: { scale: number }) => ({ width: 100 * scale, height: 150 * scale }),
          render: (_: any) => ({ promise: Promise.resolve() })
        })
      })
    })
  }
  __setPdfJsForTest(mockLib)
}

describe('convertPdfToImage', () => {
  beforeEach(() => {
    vi.restoreAllMocks()
    installPdfJsMock()
  })

  it('converts a valid PDF to a PNG image (toBlob path)', async () => {
    installCanvasMock()
    const pdfFile = new File([new Uint8Array([37, 80, 68, 70])], 'test.pdf', { type: 'application/pdf' })

    const res = await convertPdfToImage(pdfFile)
    expect(res.file).toBeTruthy()
    expect(typeof res.imageUrl).toBe('string')
    expect(res.error).toBeUndefined()
    expect(res.file?.name).toBe('test.png')
  })

  it('falls back to dataURL when toBlob returns null', async () => {
    installCanvasMock({ toBlobReturnsNull: true })
    const pdfFile = new File([new Uint8Array([37, 80, 68, 70])], 'another.pdf', { type: 'application/pdf' })

    const res = await convertPdfToImage(pdfFile)
    expect(res.file).toBeTruthy()
    expect(res.imageUrl).toBeTruthy()
  })

  it('returns an error for non-PDF files', async () => {
    installCanvasMock()
    const notPdf = new File([new Uint8Array([0, 1, 2])], 'note.txt', { type: 'text/plain' })
    const res = await convertPdfToImage(notPdf as any)
    expect(res.file).toBeNull()
    expect(res.error).toMatch(/not a valid PDF/i)
  })
})
