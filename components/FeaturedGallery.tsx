
"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

type Photo = {
  id: number;
  src: string;
  title: string;
  alt: string;
};

type Props = {
  photos: Photo[];
  onSelect: (index: number) => void;
};

type PendingSlide = {
  slot: number;
  index: number;
  loaded: boolean;
};

export default function FeaturedGallery({
  photos,
  onSelect,
}: Props) {
  const panelCount = Math.min(3, photos.length);

  const [shown, setShown] = useState(
    Array.from({ length: panelCount }, (_, i) => i)
  );

  const [lastSlot, setLastSlot] = useState(-1);

  const [pending, setPending] =
    useState<PendingSlide | null>(null);

  const [paused, setPaused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);

  useEffect(() => {
    const media = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const update = () => setReducedMotion(media.matches);

    update();
    media.addEventListener("change", update);

    return () => media.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (
      paused ||
      hovered ||
      reducedMotion ||
      pending ||
      photos.length <= panelCount
    ) {
      return;
    }

    const timeout = window.setTimeout(() => {
      // Randomly select a photograph not currently displayed
      const availablePhotos = Array.from(
        { length: photos.length },
        (_, index) => index
      ).filter((index) => !shown.includes(index));

      const index =
        availablePhotos[
          Math.floor(Math.random() * availablePhotos.length)
        ];

      // Randomly select a panel, avoiding consecutive repeats
      const availableSlots = shown
        .map((_, slot) => slot)
        .filter(
          (slot) => panelCount === 1 || slot !== lastSlot
        );

      const slot =
        availableSlots[
          Math.floor(Math.random() * availableSlots.length)
        ];

      setPending({
        slot,
        index,
        loaded: false,
      });

      setLastSlot(slot);
    }, 1800);

    return () => window.clearTimeout(timeout);
  }, [
    paused,
    hovered,
    reducedMotion,
    pending,
    shown,
    lastSlot,
    photos.length,
    panelCount,
  ]);

  const completeTransition = () => {
    if (!pending) return;

    setShown((current) =>
      current.map((index, slot) =>
        slot === pending.slot ? pending.index : index
      )
    );

    setPending(null);
  };

  return (
    <section
      className="featured-gallery"
      aria-label="Featured photography"
    >
      <div
        className="featured-panels"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
      >
        {shown.map((index, slot) => {
          const photo = photos[index];

          const incoming =
            pending?.slot === slot ? pending : null;

          const activePhoto = incoming?.loaded
            ? photos[incoming.index]
            : photo;

          return (
            <button
              key={slot}
              className="featured-panel"
              aria-label={`View ${activePhoto.title}`}
              onClick={() =>
                onSelect(
                  incoming?.loaded ? incoming.index : index
                )
              }
            >
              <Image
                key={photo.id}
                src={photo.src}
                alt={photo.alt || photo.title}
                fill
                sizes="(max-width: 640px) 100vw, 33vw"
                className="featured-image"
                loading="eager"
              />

              {incoming && (
                <Image
                  key={photos[incoming.index].id}
                  src={photos[incoming.index].src}
                  alt=""
                  fill
                  sizes="(max-width: 640px) 100vw, 33vw"
                  loading="eager"
                  className={`featured-image featured-incoming ${
                    incoming.loaded ? "visible" : ""
                  }`}
                  onLoad={() =>
                    setPending((current) =>
                      current
                        ? { ...current, loaded: true }
                        : null
                    )
                  }
                  onError={() => setPending(null)}
                  onAnimationEnd={completeTransition}
                />
              )}

              <div className="featured-caption">
                {activePhoto.title}
              </div>
            </button>
          );
        })}
      </div>

      {!reducedMotion && photos.length > panelCount && (
        <div className="featured-controls">
          <button
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? "Play slideshow" : "Pause slideshow"}
          </button>
        </div>
      )}
    </section>
  );
}
