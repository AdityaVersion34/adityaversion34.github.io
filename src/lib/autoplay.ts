/**
 * Plays something only while it is on screen and the reader has not paused it.
 * With reduced motion it waits for the reader to press Play.
 */
export function autoplay(
  element: Element,
  button: HTMLButtonElement,
  setPlaying: (playing: boolean) => void,
) {
  let wanted = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  let visible = false;

  function update() {
    button.textContent = wanted ? 'Pause' : 'Play';
    button.setAttribute('aria-label', `${button.textContent}: ${button.dataset.playback}`);
    setPlaying(wanted && visible);
  }

  button.addEventListener('click', () => {
    wanted = !wanted;
    update();
  });
  new IntersectionObserver((entries) => {
    visible = entries.at(-1)!.isIntersecting;
    update();
  }).observe(element);

  update();
  button.hidden = false;
}
