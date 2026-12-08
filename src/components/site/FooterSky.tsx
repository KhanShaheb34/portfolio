import DottedSky, { type SkyLook } from './DottedSky';

const LOOK: SkyLook = {
  clouds: [
    { seed: 71, width: 150, height: 44, top: '6%', start: 0.08, seconds: 620 },
    { seed: 83, width: 104, height: 32, top: '34%', start: 0.58, seconds: 780 },
    {
      seed: 92,
      width: 128,
      height: 38,
      top: '14%',
      start: 0.36,
      seconds: 700,
      wideOnly: true,
    },
    {
      seed: 64,
      width: 92,
      height: 28,
      top: '40%',
      start: 0.84,
      seconds: 860,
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
 * Clouds and birds over the footer hills, on every page: four clouds on a
 * wide screen, two on a phone, and a flock that crosses once. They keep the
 * hills' order: the sky is empty while the hills grow, then the clouds grow
 * in dot by dot, then they start to drift and the birds set off. A click on
 * the hills replays all of it. It lies behind the
 * hills canvas, whose sky is see-through, so the sun, the moon and the hills
 * are always drawn over it and it never touches the hills' own dots.
 */
export default function FooterSky() {
  return <DottedSky className="footer-sky" look={LOOK} testId="footer-sky" />;
}
