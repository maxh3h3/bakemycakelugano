import type { Metadata } from 'next';
import QuizApp from '@/components/academy/QuizApp';

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const title = 'Quanto ne sai davvero di pasticceria? · Il test della Bake My Cake Academy';
  const description = '8 domande per mettere alla prova le tue conoscenze, dalla preparazione alla decorazione delle torte. Gratuito, 3 minuti.';
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: `https://bakemycakelugano.ch/${locale}/academy/quiz` },
    openGraph: {
      title,
      description,
      url: `https://bakemycakelugano.ch/${locale}/academy/quiz`,
      images: [{ url: '/images/academy/lambeth-wedding.jpg', width: 900, height: 900, alt: 'Torta nuziale in stile Lambeth di Bake My Cake' }],
    },
  };
}

export default async function AcademyQuizPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <QuizApp locale={locale} />;
}
