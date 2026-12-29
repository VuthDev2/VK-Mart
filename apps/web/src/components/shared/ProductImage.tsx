import { useEffect, useState } from 'react';

export const PRODUCT_IMAGE_FALLBACK = '/images/products/fallback.svg';

type Props = {
  src?: string | null;
  alt: string;
  className?: string;
};

/** Product photo with the shared fallback when the image is missing or fails to load. */
export default function ProductImage({ src, alt, className = '' }: Props) {
  const [failed, setFailed] = useState(false);

  useEffect(() => { setFailed(false); }, [src]);

  const finalSrc = !src || failed ? PRODUCT_IMAGE_FALLBACK : src;

  return (
    <img
      src={finalSrc}
      alt={alt}
      width={640}
      height={640}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => { if (!failed) setFailed(true); }}
      className={className}
    />
  );
}
