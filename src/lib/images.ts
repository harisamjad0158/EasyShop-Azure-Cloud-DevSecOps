import { existsSync } from 'node:fs';
import path from 'node:path';

const known = new Map<string, boolean>();

/**
 * Leaves out image references whose file is not in the original repository
 * (13 grocery products), so pages show a neutral placeholder instead of a
 * broken picture. The reference itself stays unchanged in the database.
 */
export function existingImages(images: string[] | undefined): string[] {
  return (images ?? []).filter((image) => {
    if (!image.startsWith('/') || image.includes('..')) return false;
    let exists = known.get(image);
    if (exists === undefined) {
      exists = existsSync(path.join(/* turbopackIgnore: true */ process.cwd(), 'public', image));
      known.set(image, exists);
    }
    return exists;
  });
}
