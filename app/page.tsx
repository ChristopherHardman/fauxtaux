
"use client";

import Image from "next/image";
import { useRef, useState } from "react";

import photos from "../data/photos.json";
import galleries from "../data/galleries.json";
import featured from "../data/featured.json";

import FeaturedGallery from "../components/FeaturedGallery";

const categories = [
  { slug: "featured", title: "Featured" },
  { slug: "landscapes", title: "Landscapes" },
  { slug: "urban", title: "Urban" },
  { slug: "wildlife", title: "Wildlife" },
  { slug: "abstract", title: "Abstract" },
];

const photoMap = new Map(
  photos.map((photo) => [photo.id, photo])
);

export default function Home() {
  const [category, setCategory] = useState("featured");
  const [selected, setSelected] = useState(0);

  const lightbox = useRef<HTMLDialogElement>(null);

  const photoIds =
    category === "featured"
      ? featured
      : galleries.find(
        (gallery) =>
          gallery.slug === category &&
          gallery.status === "publish"
      )?.photoIds ?? [];

  const visiblePhotos = photoIds.flatMap((id) => {
    const photo = photoMap.get(id);
    return photo ? [photo] : [];
  });

  const selectedPhoto = visiblePhotos[selected];

  const changePhoto = (direction: number) => {
    const count = visiblePhotos.length;

    if (count > 0) {
      setSelected(
        (current) => (current + direction + count) % count
      );
    }
  };

  return (
    <div className="portfolio">
      <header className="portfolio-header">
        <button
          className="wordmark"
          onClick={() => setCategory("featured")}
        >
          faux<span>taux</span>
        </button>

        <nav className="portfolio-nav" aria-label="Galleries">
          {categories.map(({ slug, title }) => (
            <button
              key={slug}
              aria-pressed={category === slug}
              className={category === slug ? "active" : ""}
              onClick={() => {
                setCategory(slug);
                setSelected(0);
              }}
            >
              {title}
            </button>
          ))}
        </nav>
      </header>

      <main className="portfolio-main">


        <h1 className="sr-only">
          {category === "featured"
            ? "FauxTaux — Travel photography by Chris Hardman"
            : categories.find((item) => item.slug === category)?.title}
        </h1>


        {category === "featured" ? (
          <FeaturedGallery
            photos={visiblePhotos}
            onSelect={(index) => {
              setSelected(index);
              lightbox.current?.showModal();
            }}
          />
        ) : (
          <div className="photo-grid">
            {visiblePhotos.map((photo, index) => (
              <button
                key={photo.id}
                className="photo-item"
                onClick={() => {
                  setSelected(index);
                  lightbox.current?.showModal();
                }}
                aria-label={`View ${photo.title}`}
              >
                <Image
                  src={photo.src}
                  alt={photo.alt || photo.title}
                  width={photo.width!}
                  height={photo.height!}
                  sizes="(max-width: 640px) 100vw, (max-width: 1000px) 50vw, 33vw"
                />

                <div className="photo-caption">
                  {photo.title}
                </div>
              </button>
            ))}
          </div>
        )}

      </main>

      <footer className="portfolio-footer">
        <span>
          © Chris Hardman
        </span>

        <div>
          <a href="https://www.instagram.com/fauxtaux/">
            Instagram
          </a>
        </div>
      </footer>

      <dialog
        ref={lightbox}
        className="photo-lightbox"
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft") changePhoto(-1);
          if (event.key === "ArrowRight") changePhoto(1);
        }}
      >
        {selectedPhoto && (
          <>
            <button
              className="lightbox-close"
              aria-label="Close photograph"
              onClick={() => lightbox.current?.close()}
            >
              ×
            </button>

            <button
              className="lightbox-prev"
              aria-label="Previous photograph"
              onClick={() => changePhoto(-1)}
            >
              ‹
            </button>

            <Image
              src={selectedPhoto.src}
              alt={selectedPhoto.alt || selectedPhoto.title}
              width={selectedPhoto.width!}
              height={selectedPhoto.height!}
              sizes="90vw"
              className="lightbox-image"
            />

            <button
              className="lightbox-next"
              aria-label="Next photograph"
              onClick={() => changePhoto(1)}
            >
              ›
            </button>

            <p className="lightbox-caption">
              {selectedPhoto.title}
            </p>
          </>
        )}
      </dialog>
    </div>
  );
}
