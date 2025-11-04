import { asset } from "~/lib/utils";

export interface PdfConversionResult {
    imageUrl: string;
    file: File | null;
    error?: string;
}

let pdfjsLib: any = null;
let isLoading = false;
let loadPromise: Promise<any> | null = null;

async function loadPdfJs(): Promise<any> {
    if (pdfjsLib) return pdfjsLib;
    if (loadPromise) return loadPromise;

    isLoading = true;

    // Dynamically import pdfjs and its worker in a way that works with Vite/React Router
    loadPromise = (async () => {
        // @ts-expect-error - dynamic import of ESM namespace
        const lib = await import("pdfjs-dist/build/pdf.mjs");

        try {
            // Ask the bundler (Vite) for a URL to the worker that matches the installed version
            // The ?url suffix makes Vite return a URL string to the asset
            // @ts-expect-error - Vite returns a URL string via default export
            const workerMod = await import("pdfjs-dist/build/pdf.worker.min.mjs?url");
            const workerSrc: string = (workerMod as any).default || (workerMod as any);
            if (workerSrc) {
                lib.GlobalWorkerOptions.workerSrc = workerSrc;
            } else {
                // Fallback to public path (ensure public/pdf.worker.min.mjs matches package version)
                lib.GlobalWorkerOptions.workerSrc = asset("pdf.worker.min.mjs");
            }
        } catch (e) {
            // Fallback to public path; also console.warn for visibility
            try {
                lib.GlobalWorkerOptions.workerSrc = asset("pdf.worker.min.mjs");
            } catch {}
            console.warn("pdf2img: Failed to load worker via bundler, falling back to public path.", e);
        }

        pdfjsLib = lib;
        isLoading = false;
        return lib;
    })();

    return loadPromise;
}

export function __setPdfJsForTest(lib: any) {
    pdfjsLib = lib;
}

export async function convertPdfToImage(
    file: File
): Promise<PdfConversionResult> {
    try {
        if (!file || !/\.pdf$/i.test(file.name)) {
            return {
                imageUrl: "",
                file: null,
                error: "Input is not a valid PDF file",
            };
        }

        const lib = await loadPdfJs();

        const arrayBuffer = await file.arrayBuffer();
        const pdf = await lib.getDocument({ data: arrayBuffer }).promise;
        const page = await pdf.getPage(1);

        const viewport = page.getViewport({ scale: 3 });

        // Create a canvas context (try HTMLCanvasElement first, then OffscreenCanvas)
        let canvas: any = document.createElement("canvas");
        let context: CanvasRenderingContext2D | null = canvas.getContext("2d");
        if (!context && typeof (globalThis as any).OffscreenCanvas !== "undefined") {
            const off = new (globalThis as any).OffscreenCanvas(viewport.width, viewport.height);
            context = off.getContext("2d");
            canvas = off;
        }
        if (!context) {
            return {
                imageUrl: "",
                file: null,
                error: "Canvas 2D context is not available in this environment",
            };
        }

        canvas.width = viewport.width;
        canvas.height = viewport.height;

        try {
            (context as any).imageSmoothingEnabled = true;
            (context as any).imageSmoothingQuality = "high";
        } catch {}

        await page.render({ canvasContext: context as any, viewport }).promise;

        // Try toBlob first, then fall back to dataURL
        const toBlobFromCanvas = async (): Promise<Blob | null> => {
            if (typeof (canvas as HTMLCanvasElement).toBlob === "function") {
                return await new Promise<Blob | null>((resolve) => {
                    (canvas as HTMLCanvasElement).toBlob?.(
                        (blob) => resolve(blob),
                        "image/png",
                        1.0
                    );
                });
            }
            return null;
        };

        let blob = await toBlobFromCanvas();
        if (!blob) {
            const dataUrl = (canvas as HTMLCanvasElement).toDataURL?.("image/png");
            if (dataUrl) {
                blob = await fetch(dataUrl).then((r) => r.blob());
            }
        }

        if (!blob) {
            return {
                imageUrl: "",
                file: null,
                error: "Failed to create image blob from canvas",
            };
        }

        const originalName = file.name.replace(/\.pdf$/i, "");
        const imageFile = new File([blob], `${originalName}.png`, {
            type: "image/png",
        });

        return {
            imageUrl: URL.createObjectURL(blob),
            file: imageFile,
        };
    } catch (err: any) {
        // Provide a concise error message
        const msg = err?.message || String(err);
        return {
            imageUrl: "",
            file: null,
            error: `Failed to convert PDF: ${msg}`,
        };
    }
}