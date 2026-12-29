// The one graphics setting, kept between visits. High is the full picture; Low is for
// phones and older computers that struggle: half the pixels, no shadows and no bloom.

const KEY = 'channel-0:graphics';

function load(): boolean {
  try {
    return localStorage.getItem(KEY) !== 'low';
  } catch {
    return true;
  }
}

let high = load();

export function isHighQuality(): boolean {
  return high;
}

export function toggleQuality(): void {
  high = !high;
  try {
    localStorage.setItem(KEY, high ? 'high' : 'low');
  } catch {
    // Private browsing: the choice just lasts until the page closes.
  }
}
