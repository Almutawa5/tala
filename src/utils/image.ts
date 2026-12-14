export async function compressPieceImage(file: File): Promise<string> {
    if (!file.type.startsWith('image/')) {
        throw new Error('Selected file is not an image.');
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
        return dataUrl;
    }

    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    let result = canvas.toDataURL('image/jpeg', 0.8);
    if (result.length > 180000) {
        result = canvas.toDataURL('image/jpeg', 0.65);
    }
    if (result.length > 180000) {
        result = canvas.toDataURL('image/jpeg', 0.5);
    }
    return result;
}
