import DottedSky, { type SkyLook } from '@/components/site/DottedSky';

const LOOK: SkyLook = {
  clouds: [
    { seed: 11, width: 210, height: 64, top: '5%', start: 0.04, seconds: 420 },
    { seed: 27, width: 150, height: 46, top: '33%', start: 0.6, seconds: 560 },
    { seed: 58, width: 176, height: 54, top: '52%', start: 0.22, seconds: 500 },
    { seed: 43, width: 118, height: 38, top: '76%', start: 0.7, seconds: 480 },
  ],
  stars: true,
  nightBirds: true,
  nightClouds: 0.2,
  // The space left between the end of the title and intro words and the sky.
  gapAfterText: 36,
};

/**
 * A little sky in the empty space right of the home title, on wide screens
 * only: four faint clouds, a flock that crosses once after load, and stars at
 * night. It starts a small gap after the words, and the .hero-sky rules in
 * globals.css keep it clear of the title and the controls.
 */
export default function HeroSky() {
  return <DottedSky className="hero-sky" look={LOOK} testId="hero-sky" />;
}
