import Image from "next/image";
import Link from "next/link";
import { CardCartButton } from "@/components/store/cart/CardCartButton";
import { DiscountBadge, PriceTag } from "@/components/store/catalog/PriceTag";
import { Section } from "@/components/store/Section";
import type { ProductCard } from "@/features/catalog/service";

export function FeaturedSection({
  eyebrow,
  heading,
  copy,
  products,
}: {
  eyebrow: string;
  heading: string;
  copy: string;
  products: ProductCard[];
}) {
  if (products.length === 0) return null;

  return (
    <Section id="edit" className="bg-card">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h2 className="mt-4 font-serif text-4xl lg:text-6xl">{heading}</h2>
          <p className="text-muted-foreground mt-4 max-w-md text-sm">{copy}</p>
        </div>
        <span className="text-muted-foreground text-[10px] tracking-[0.28em] uppercase">Scroll →</span>
      </div>

      {/* scroll-pl matches pl so CSS scroll snap treats the padded edge as the valid "start" —
          without it, proximity snapping nudges the rest position past the gutter on load, since
          it otherwise only considers the raw (unpadded) viewport edge a snap target. */}
      <div className="-mx-6 mt-14 flex snap-x gap-6 overflow-x-auto pr-0 pb-6 pl-6 lg:mx-0 lg:pl-0 scroll-pl-6 lg:scroll-pl-0">
        {products.map((product) => (
          <article
            key={product.id}
            className="tilt-card bg-background group flex w-[280px] shrink-0 snap-start flex-col lg:w-[330px]"
          >
            <Link href={`/product/${product.slug}`} className="relative block aspect-[3/4] w-full shrink-0 overflow-hidden">
              {product.image ? (
                <Image
                  src={product.image.path}
                  alt={product.image.alt ?? product.name}
                  width={product.image.width}
                  height={product.image.height}
                  sizes="(min-width: 1024px) 330px, 280px"
                  loading="lazy"
                  className="h-full w-full object-cover transition-transform duration-[900ms] group-hover:scale-105"
                />
              ) : (
                <div className="bg-muted h-full w-full" />
              )}
              {product.price.badge && <DiscountBadge label={product.price.badge} className="absolute top-3 left-3" />}
            </Link>
            <div className="flex flex-1 flex-col p-6">
              {/* Same rule as the shop grid: name and description up to two lines each with "…", no
                  reserved room; the cards in the row are equally tall and the price and button sit at
                  the bottom, so any extra space is above the price of the shorter card. */}
              <h3 title={product.name} className="line-clamp-2 font-serif text-xl leading-tight sm:text-2xl">
                {product.name}
              </h3>
              {product.shortDescription && (
                <p className="text-muted-foreground/75 mt-1 line-clamp-2 text-[11px] leading-4 sm:text-xs">
                  {product.shortDescription}
                </p>
              )}
              <div className="mt-auto pt-4">
                <PriceTag price={product.price} from={product.priceFrom} className="text-sm tracking-[0.02em] sm:tracking-widest" />
              </div>
              <div className="mt-5">
                <CardCartButton card={product} />
              </div>
            </div>
          </article>
        ))}
        {/* Chrome/WebKit drop a scroll container's trailing padding from its scrollable width, so
            the px-6 meant to gutter the last card never shows up once scrolled all the way right;
            a real (empty) flex item after it is immune to that and keeps the two ends matching. */}
        <div aria-hidden className="shrink-0 lg:hidden" />
      </div>
    </Section>
  );
}
