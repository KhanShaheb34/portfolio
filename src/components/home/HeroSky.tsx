import DottedSky, { type SkyLook } from '@/components/site/DottedSky';

const LOOK: SkyLook = {
  clouds: [
    { seed: 11, width: 210, height: 64, top: '5%', start: 0.04, speed: 6 },
    { seed: 27, width: 150, height: 46, top: '33%', start: 0.6, speed: 4.5 },
    { seed: 58, width: 176, height: 54, top: '52%', start: 0.22, speed: 5.2 },
    { seed: 43, width: 118, height: 38, top: '76%', start: 0.7, speed: 4.8 },
  ],
  stars: true,
  nightBirds: true,
  nightClouds: 0.2,
  // The space left between the end of the title and intro words and the sky.
  gapAfterText: 36,
};

/**
 * A little sky above the home title on phones and to its right on wide
 * screens: four faint clouds, a flock that crosses once after load, and stars at
 * night. It starts a small gap after the words, and the .hero-sky rules in
 * globals.css and journey.css keep it clear of the title and the controls.
 */
export default function HeroSky() {
  return <DottedSky className="hero-sky" look={LOOK} testId="hero-sky" />;
}

const EDGE: SkyLook = {
  clouds: [
    { seed: 14, width: 134, height: 44, top: '34%', start: 0.36, speed: 3 },
    { seed: 62, width: 96, height: 32, top: '70%', start: 0.59, speed: 4 },
  ],
  stars: false,
  nightBirds: false,
  nightClouds: 0.18,
};

/** A pair of small, clipped windows onto the sky outside the reading column. */
export function MarginSky() {
  return (
    <>
      <DottedSky
        className="margin-sky margin-west"
        look={EDGE}
        testId="west-sky"
      />
      <DottedSky
        className="margin-sky margin-east"
        look={EDGE}
        testId="east-sky"
      />
    </>
  );
}
