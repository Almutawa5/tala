const ALLOWED_INPUT_IMAGE_TYPES = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/heic',
    'image/heif',
    'image/avif',
]);

const SAFE_PIECE_PHOTO_RE = /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/;
const MAX_PIECE_PHOTO_LENGTH = 220000;

export function isSafePiecePhotoDataUrl(value: unknown): value is string {
    return (
        typeof value === 'string' &&
        value.length > 0 &&
        value.length <= MAX_PIECE_PHOTO_LENGTH &&
        SAFE_PIECE_PHOTO_RE.test(value)
    );
}

export function isSafeHttpUrl(value: unknown): value is string {
    if (typeof value !== 'string' || value.length === 0 || value.length > 500) {
        return false;
    }
    try {
        const parsed = new URL(value);
        return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
        return false;
    }
}

export async function compressPieceImage(file: File): Promise<string> {
    if (!ALLOWED_INPUT_IMAGE_TYPES.has(file.type.toLowerCase())) {
        throw new Error('Selected file is not a supported raster image.');
    }

    const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => {
            if (typeof reader.result === 'string') {
                resolve(reader.result);
            } else {
                reject(new Error('Failed to read image file.'));
            }
        };
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(file);
    });

    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
        const image = new Image();
        image.onload = () => resolve(image);
        image.onerror = () => reject(new Error('Invalid image format.'));
        image.src = dataUrl;
    });

    const MAX_DIM = 640;
    let { width, height } = img;
    if (width > MAX_DIM || height > MAX_DIM) {
        if (width >= height) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
        } else {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
        }
    }

    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, width);
    canvas.height = Math.max(1, height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
        throw new Error('Unable to process image safely.');
    }

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let result = canvas.toDataURL('image/jpeg', 0.8);
    if (result.length > 180000) {
        result = canvas.toDataURL('image/jpeg', 0.65);
    }
    if (result.length > 180000) {
        result = canvas.toDataURL('image/jpeg', 0.5);
    }
    if (!isSafePiecePhotoDataUrl(result)) {
        throw new Error('Processed image exceeds allowed size or format.');
    }
    return result;
}

