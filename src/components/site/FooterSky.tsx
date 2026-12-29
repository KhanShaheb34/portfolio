import DottedSky, { type SkyLook } from './DottedSky';

const LOOK: SkyLook = {
  clouds: [
    { seed: 71, width: 150, height: 44, top: '6%', start: 0.08, speed: 6.5 },
    { seed: 83, width: 104, height: 32, top: '34%', start: 0.58, speed: 5 },
    {
      seed: 92,
      width: 128,
      height: 38,
      top: '14%',
      start: 0.36,
      speed: 5.8,
      wideOnly: true,
    },
    {
      seed: 64,
      width: 92,
      height: 28,
      top: '40%',
      start: 0.84,
      speed: 4.5,
      wideOnly: true,
    },
  ],
  // The hills picture paints its own stars and moon; at night the clouds
  // step back and the birds stay away, so those remain the subject.
  stars: false,
  nightBirds: false,
  nightClouds: 0.09,
  afterHills: true,
};

/**
 * Clouds and birds over the footer hills. The sky stays empty until the hills
 * have grown. It lies behind their canvas, whose own sky is see-through.
 */
export default function FooterSky() {
  return <DottedSky className="footer-sky" look={LOOK} testId="footer-sky" />;
}
