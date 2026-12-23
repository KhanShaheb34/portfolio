import type { Metadata } from 'next';
import Link from 'next/link';
import PhotoWall from '@/components/photos/PhotoWall';
import ExternalLink from '@/components/transcript/ExternalLink';
import PageFoot from '@/components/transcript/PageFoot';
import PageShell from '@/components/transcript/PageShell';
import { getAllPhotos, getPhotoGroups } from '@/lib/photos';
import { shareMeta } from '@/lib/share';
import { numberWord } from '@/lib/text';

const INSTAGRAM = 'https://www.instagram.com/_khanshaheb/';

export const metadata: Metadata = shareMeta({
  title: 'Photography',
  description:
    'Photos by Shakirul Hasan Khan: birds, clouds, street corners and evening light.',
  path: '/photos',
  card: 'photos',
});

export default function PhotosPage() {
  const count = numberWord(getAllPhotos().length, { capital: true });

  return (
    <PageShell
      current="about"
      foot={
        <PageFoot
          aside={
            <ExternalLink href={INSTAGRAM}>More on Instagram</ExternalLink>
          }
          next={{ prefix: 'Back to ', label: 'about me', href: '/about' }}
        />
      }
      label={
        <>
          <Link className="text-muted" href="/about" prefetch>
            About
          </Link>{' '}
          / Photography
        </>
      }
      layout="rows"
      lede={`${count} things I stopped for, many of them overhead.`}
      title="What do you see out there?"
    >
      <PhotoWall groups={getPhotoGroups()} />
    </PageShell>
  );
}
