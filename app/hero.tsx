import Image from 'next/image';
import { ArrowLeft, ArrowRight, ArrowUpRight, Plus } from 'lucide-react';
import { useState } from 'react';
import { money, type Product, type Settings } from '@/lib/catalog.mts';

type HeroProps = {
  shop: (filter: string) => void;
  products: Product[];
  slides: Settings['slides'];
  details: (product: Product) => void;
};

export default function Hero({ shop, products, details, slides }: HeroProps) {
  const [position, select] = useState(0);
  const index = position % slides.length;
  const slide = slides[index];
  const featured = products.find((p) => p.id === slide.product);
  return (
    <section className={`hero slide${index} ${slide.photo ? 'photo' : ''}`} aria-label="Featured collections">
      <div className="copy" key={slide.title} aria-live="polite">
        <h1 className={Math.max(slide.title.length, slide.accent.length) > 14 ? 'long-title' : ''}>
          {slide.title}
          <br />
          {slide.accent}
          <svg className="smile" viewBox="0 0 80 80" aria-hidden>
            <circle cx="40" cy="40" r="40" fill="#ffeb55" />
            <g fill="currentColor">
              <ellipse cx="29" cy="31" rx="4" ry="9" />
              <ellipse cx="51" cy="31" rx="4" ry="9" />
            </g>
            <path
              d="M18 45C24 68 56 68 62 45"
              stroke="currentColor"
              strokeWidth="5"
              strokeLinecap="round"
              fill="none"
            />
          </svg>
        </h1>
        <p>{slide.copy}</p>
        <button className="primary" onClick={() => shop(slide.filter)}>
          {slide.action}
          <ArrowUpRight size={21} />
        </button>
      </div>
      <div className="scene">
        <svg className="trail" viewBox="0 0 740 470" aria-hidden>
          <path
            d="M-70 525C-40 289 205 441 341 277S696 41 631 164S502 93 789 22"
            fill="none"
            stroke="white"
            strokeWidth="4"
            strokeDasharray="10 13"
            strokeLinecap="round"
          />
        </svg>
        <div className="model" key={slide.image}>
          <Image loading="eager" fetchPriority="high" unoptimized src={slide.image} alt="" fill />
        </div>
        {featured && (
          <button className="hotspot" onClick={() => details(featured)}>
            <span>
              <Plus size={22} />
            </span>
            <span>
              {featured.name}
              <small>{money(featured.price)}</small>
            </span>
          </button>
        )}
      </div>
      {slides.length > 1 && (
        <div className="pager">
          <button
            aria-label="Previous slide"
            onClick={() => select((index + slides.length - 1) % slides.length)}>
            <ArrowLeft />
          </button>
          <button aria-label="Next slide" onClick={() => select((index + 1) % slides.length)}>
            <ArrowRight />
          </button>
          <span>0{index + 1}</span>
          <div>
            {slides.map((item, i) => (
              <button
                key={i}
                aria-label={`Slide ${i + 1}`}
                aria-pressed={index === i}
                onClick={() => select(i)}
              />
            ))}
          </div>
          0{slides.length}
        </div>
      )}
    </section>
  );
}
