import { supabase } from './supabase';

// Videos pesados de Supabase con una copia comprimida servida desde la web.
// Si se elige otro video en el panel, se usa ese tal cual.
const COMPRESSED_VIDEOS: Record<string, string> = {
  '12564706_1080_1920_30fps.mp4': '/videos/portada-1080.mp4?v=2',
};

function lighten(value: string): string {
  const match = Object.keys(COMPRESSED_VIDEOS).find((name) => value.endsWith(name));
  return match ? COMPRESSED_VIDEOS[match] : value;
}

/**
 * Fetches a map of setting_key → setting_value from the site_settings table.
 * Safe to call at SSR time. Returns {} when Supabase isn't configured or on error.
 */
export async function getSiteSettings(
  keys: string[]
): Promise<Record<string, string>> {
  if (!supabase || keys.length === 0) return {};

  try {
    const { data, error } = await supabase
      .from('site_settings')
      .select('setting_key, setting_value')
      .in('setting_key', keys);

    if (error || !data) return {};

    return Object.fromEntries(
      data.map((row: { setting_key: string; setting_value: string | null }) => [
        row.setting_key,
        lighten(row.setting_value || ''),
      ])
    );
  } catch {
    return {};
  }
}
