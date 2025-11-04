import {type ClassValue, clsx} from "clsx";
import {twMerge} from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs))
}

export function formatSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';

    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB', 'TB'];

    // Determine the appropriate unit by calculating the log
    const i = Math.floor(Math.log(bytes) / Math.log(k));

    // Format with 2 decimal places and round
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

export const generateUUID = () => crypto.randomUUID();

// Prefix an asset path with the app base URL (works on GitHub Pages subpaths)
export function asset(path: string): string {
    const base: string = (import.meta as any)?.env?.BASE_URL ?? '/';
    const cleanBase = base.endsWith('/') ? base : base + '/';
    const cleanPath = path.replace(/^\/+/, '');
    return cleanBase + cleanPath;
}
