import titleKeyArt from '../assets/images/title_temple_keyart_1798365483818.jpg';
import kindledEmblem from '../assets/images/diff_kindled_emblem_1798365483688.jpg';
import standardEmblem from '../assets/images/diff_standard_emblem_1798365484397.jpg';
import eclipseEmblem from '../assets/images/diff_eclipse_emblem_1798365485278.jpg';
import type { DifficultyId } from '../game/types';

export const TITLE_KEY_ART_URL = titleKeyArt;

export const DIFFICULTY_EMBLEM_URLS: Record<DifficultyId, string> = {
  kindled: kindledEmblem,
  standard: standardEmblem,
  eclipse: eclipseEmblem,
};

export const MENU_PRELOAD_URLS: string[] = [
  titleKeyArt,
  kindledEmblem,
  standardEmblem,
  eclipseEmblem,
];
