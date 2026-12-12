import Link from 'next/link';
import './journey.css';
import Conversation from '@/components/home/Conversation';
import HeroSky, { MarginSky } from '@/components/home/HeroSky';
import SiteHeader from '@/components/site/SiteHeader';
import Frame from '@/components/transcript/Frame';
import { conversation } from '@/lib/conversation';
import { getOrderedProjects } from '@/lib/projects';

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Shakirul Hasan Khan',
  jobTitle: 'Software Engineer',
  description:
    "Software engineer from Bangladesh. I work at Ramble, write Montu Mia's System Design, and I'm starting Thinking Lab in Sylhet.",
  url: 'https://shakirul.com',
  sameAs: [
    'https://github.com/KhanShaheb34',
    'https://linkedin.com/in/shakirulhasan',
    'https://montumia.com',
    'https://x.com/shaakirul',
  ],
  knowsAbout: [
    'Software Engineering',
    'Artificial Intelligence',
    'System Design',
    'React',
    'NextJS',
    'TypeScript',
    'Rust',
    'Python',
    'Swift',
    'Full-Stack Development',
    'Technical Writing',
  ],
  alumniOf: {
    '@type': 'EducationalOrganization',
    name: 'Shahjalal University of Science & Technology',
    degree: 'B.Sc. (Engg.) Software Engineering',
  },
  worksFor: [
    {
      '@type': 'Organization',
      name: 'Ramble',
      url: 'https://www.ramble.ai/',
    },
    {
      '@type': 'Organization',
      name: 'Thinking Lab',
      url: 'https://thinkinglab.info',
    },
  ],
};

export default function Home() {
  const projectCount = getOrderedProjects().length;
  const askEnabled = process.env.ASK_ENABLED === '1';

  return (
    <>
      <script
        // biome-ignore lint/security/noDangerouslySetInnerHtml: <Setting data for search engine>
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
        type="application/ld+json"
      />
      <Frame>
        <SiteHeader />
        <main className="home-main flex flex-col" data-testid="home-shell">
          {/* The title and intro keep to the left; the little sky sits in the space beside them. */}
          <div className="home-hero relative mt-16 phone:mt-8">
            <h1 className="m-0 max-w-[760px] text-balance font-medium text-[clamp(1.875rem,3.6vw,3rem)] leading-[1.12] tracking-[-0.02em]">
              A short conversation with Shakirul
              <span className="phone:hidden"> Hasan Khan</span>.
            </h1>
            <p className="mt-5 phone:mt-3 mb-0 max-w-[580px] text-pretty phone:text-[1.0625rem] text-[1.1875rem] text-muted leading-[1.55]">
              I build <Link href="/projects/ramble">Peaches</Link> at Ramble. It
              turns conversations into notes and checklists. I gave my portfolio
              the same job.
            </p>
            <HeroSky />
          </div>
          <MarginSky />
          <Conversation
            askEnabled={askEnabled}
            data={conversation}
            projectCount={projectCount}
          />
        </main>
      </Frame>
    </>
  );
}
