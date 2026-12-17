"use client";

import React, { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";
import { ArrowUpRight, X, ChevronLeft, ChevronRight, FolderOpen, ArrowLeft } from "lucide-react";
import {
  ContainerAnimated,
  ContainerScroll,
  ContainerStagger,
  ContainerSticky,
  GalleryCol,
  GalleryContainer,
} from "@/components/ui/container-scroll-gallery";
import { TickerRibbon } from "@/components/TickerRibbon";
import { CircularGallery } from "./CircularGallery";

export interface GalleryPhoto {
  id: string;
  src: string;
  alt: string;
  caption: string;
  description?: string;
  tag: string;
  album?: string;
}

const BLOOD_DONATION_PHOTOS: GalleryPhoto[] = [
  {
    id: "blood-01",
    src: "/gallery/Blood-Donate/gallery-01.jpg",
    alt: "UNIHOPE Foundation blood donation camp team in Chennai",
    caption: "Blood Donation Camp Team",
    tag: "Blood Donation",
    album: "Blood Donation",
  },
  {
    id: "blood-02",
    src: "/gallery/Blood-Donate/gallery-02.jpg",
    alt: "UNIHOPE volunteers at blood donation drive",
    caption: "Volunteer Blood Drive",
    tag: "Blood Donation",
    album: "Blood Donation",
  },
  {
    id: "blood-03",
    src: "/gallery/Blood-Donate/gallery-03.jpg",
    alt: "UNIHOPE Foundation blood donation awareness session",
    caption: "Donor Awareness & Registration",
    tag: "Blood Donation",
    album: "Blood Donation",
  },
  {
    id: "blood-04",
    src: "/gallery/Blood-Donate/gallery-04.jpg",
    alt: "UNIHOPE community blood donation coordinators",
    caption: "Camp Coordination Team",
    tag: "Blood Donation",
    album: "Blood Donation",
  },
  {
    id: "blood-05",
    src: "/gallery/Blood-Donate/gallery-05.jpg",
    alt: "UNIHOPE Foundation donors with appreciation certificates",
    caption: "Donor Appreciation",
    tag: "Blood Donation",
    album: "Blood Donation",
  },
  {
    id: "blood-06",
    src: "/gallery/Blood-Donate/gallery-06.jpg",
    alt: "Medical team assisting blood donor at UNIHOPE camp",
    caption: "Safe Blood Collection",
    tag: "Blood Donation",
    album: "Blood Donation",
  },
  {
    id: "blood-07",
    src: "/gallery/Blood-Donate/gallery-07.jpg",
    alt: "Donor health screening before blood donation",
    caption: "Pre-Donation Screening",
    tag: "Blood Donation",
    album: "Blood Donation",
  },
  {
    id: "blood-08",
    src: "/gallery/Blood-Donate/gallery-08.jpg",
    alt: "Medical staff checking vitals at blood donation camp",
    caption: "Medical Care & Vitals Check",
    tag: "Blood Donation",
    album: "Blood Donation",
  },
  {
    id: "blood-09",
    src: "/gallery/Blood-Donate/gallery-09.jpg",
    alt: "Doctor examining volunteer donor at UNIHOPE camp",
    caption: "Clinical Support Team",
    tag: "Blood Donation",
    album: "Blood Donation",
  },
  {
    id: "blood-10",
    src: "/gallery/Blood-Donate/gallery-10.jpg",
    alt: "UNIHOPE Foundation blood donation camp milestone in Chennai",
    caption: "Community Blood Drive Milestone",
    tag: "Blood Donation",
    album: "Blood Donation",
  },
];

const EDUCATION_DONATION_FILES = [
  "IMG_7003.JPG",
  "IMG_7006.JPG",
  "IMG_7021.JPG",
  "IMG_7029.JPG",
  "IMG_7032.JPG",
  "IMG_7034.JPG",
  "IMG_7052.JPG",
  "IMG_7073.JPG",
  "IMG_7096.JPG",
  "IMG_7114.JPG",
  "IMG_7124.JPG",
  "IMG_7132.JPG",
  "IMG_7134.JPG",
  "IMG_7141.JPG",
  "IMG_7150.JPG",
  "IMG_7156.JPG",
  "IMG_7161.JPG",
  "IMG_7170.JPG",
  "IMG_7172.JPG",
  "IMG_7189.JPG",
  "IMG_7207.JPG",
  "IMG_7211.JPG",
];

const EDUCATION_DONATION_PHOTOS: GalleryPhoto[] = EDUCATION_DONATION_FILES.map(
  (filename, idx) => ({
    id: `edu-${idx + 1}`,
    src: `/gallery/Education-Donation/${filename}`,
    alt: `UNIHOPE Foundation Education Donation drive moment ${idx + 1}`,
    caption: `Education Support Drive #${idx + 1}`,
    tag: "Education Donation",
    album: "Education Donation",
  }),
);

const GALLERY_PHOTOS: GalleryPhoto[] = [
  ...BLOOD_DONATION_PHOTOS,
  ...EDUCATION_DONATION_PHOTOS,
];

export function Gallery() {
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [selectedAlbum, setSelectedAlbum] = useState<string | null>(null);
  const publishedDocs = useQuery(api.gallery.getPublishedGallery);

  const photos: GalleryPhoto[] = useMemo(() => {
    if (publishedDocs && publishedDocs.length > 0) {
      const dynamicPhotos: GalleryPhoto[] = publishedDocs.map((doc) => ({
        id: String(doc._id),
        src: doc.url,
        alt: doc.altText,
        caption: doc.title,
        description: doc.description,
        tag: doc.category,
        album: doc.albumName || doc.category,
      }));
      return [...dynamicPhotos, ...GALLERY_PHOTOS];
    }
    return GALLERY_PHOTOS;
  }, [publishedDocs]);

  const { col1, col2, col3 } = useMemo(() => {
    const showcase = photos.slice(0, 12);
    const c1: GalleryPhoto[] = [];
    const c2: GalleryPhoto[] = [];
    const c3: GalleryPhoto[] = [];
    showcase.forEach((p, i) => {
      if (i % 3 === 0) c1.push(p);
      else if (i % 3 === 1) c2.push(p);
      else c3.push(p);
    });
    return { col1: c1, col2: c2, col3: c3 };
  }, [photos]);

  const folderGroups = useMemo(() => {
    const map = new Map<string, GalleryPhoto[]>();
    for (const p of photos) {
      const key = p.album || p.tag;
      const list = map.get(key) ?? [];
      list.push(p);
      map.set(key, list);
    }
    return Array.from(map.entries()).map(([name, items]) => ({
      name,
      count: items.length,
      cover: items[0],
      items,
    }));
  }, [photos]);

  const visibleArchivePhotos = useMemo(() => {
    if (!selectedAlbum) return [];
    return photos.filter((p) => (p.album || p.tag) === selectedAlbum);
  }, [photos, selectedAlbum]);

  const openLightbox = (photoId: string) => {
    const idx = photos.findIndex((p) => p.id === photoId);
    if (idx !== -1) setSelectedIdx(idx);
  };

  const closeLightbox = () => setSelectedIdx(null);

  const handlePrev = () => {
    setSelectedIdx((prev) =>
      prev === null ? null : prev === 0 ? photos.length - 1 : prev - 1
    );
  };

  const handleNext = () => {
    setSelectedIdx((prev) =>
      prev === null ? null : prev === photos.length - 1 ? 0 : prev + 1
    );
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#FBFAF6] text-[#19181A]">
      {/* ========================================================= */}
      {/* 1. ANIMATED STAGGERED HEADER                              */}
      {/* ========================================================= */}
      <section className="mx-auto w-full max-w-7xl px-4 pt-8 pb-8 sm:px-6 sm:pt-12 sm:pb-12 lg:px-8">
        <ContainerStagger className="flex flex-col items-center text-center">
          <ContainerAnimated>
            <h1 className="font-outfit text-3xl sm:text-5xl lg:text-6xl font-bold tracking-tight text-[#0A2540] max-w-3xl leading-[1.1]">
              Stories of Hope, Care &amp; Community Action
            </h1>
          </ContainerAnimated>

          <ContainerAnimated>
            <p className="mt-4 max-w-2xl font-plusJakartaSans text-sm sm:text-base lg:text-lg text-[#43474F] leading-relaxed">
              Every photograph captures real moments from UNIHOPE Foundation&apos;s
              outreach drives, educational initiatives, healthcare camps, and
              volunteer efforts across Chennai and Tamil Nadu.
            </p>
          </ContainerAnimated>
        </ContainerStagger>
      </section>

      {/* ========================================================= */}
      {/* 2. 3D PERSPECTIVE SCROLL GALLERY                          */}
      {/* ========================================================= */}
      <section aria-label="3D Scroll Photo Showcase" className="w-full px-3 sm:px-6 lg:px-8">
        <ContainerScroll className="min-h-[160vh] sm:min-h-[190vh] mx-auto max-w-7xl">
          <ContainerSticky className="top-20 flex h-[78vh] sm:h-[85vh] items-center justify-center rounded-3xl bg-[#0A2540] p-2.5 sm:p-4 shadow-2xl">
            <GalleryContainer className="gap-2.5 sm:gap-4">
              {/* Column 1 */}
              <GalleryCol yRange={["0%", "-18%"]} className="gap-2.5 sm:gap-4">
                {col1.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => openLightbox(photo.id)}
                    className="group relative aspect-[4/5] w-full overflow-hidden rounded-xl sm:rounded-2xl bg-[#012A5F] cursor-pointer text-left"
                  >
                    <Image
                      src={photo.src}
                      alt={photo.alt}
                      fill
                      unoptimized={photo.src.startsWith("http")}
                      sizes="(max-width: 640px) 33vw, 380px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A2540]/70 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                  </button>
                ))}
              </GalleryCol>

              {/* Column 2 */}
              <GalleryCol yRange={["-10%", "8%"]} className="gap-2.5 sm:gap-4">
                {col2.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => openLightbox(photo.id)}
                    className="group relative aspect-[4/5] w-full overflow-hidden rounded-xl sm:rounded-2xl bg-[#012A5F] cursor-pointer text-left"
                  >
                    <Image
                      src={photo.src}
                      alt={photo.alt}
                      fill
                      unoptimized={photo.src.startsWith("http")}
                      sizes="(max-width: 640px) 33vw, 380px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A2540]/70 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                  </button>
                ))}
              </GalleryCol>

              {/* Column 3 */}
              <GalleryCol yRange={["0%", "-14%"]} className="gap-2.5 sm:gap-4">
                {col3.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => openLightbox(photo.id)}
                    className="group relative aspect-[4/5] w-full overflow-hidden rounded-xl sm:rounded-2xl bg-[#012A5F] cursor-pointer text-left"
                  >
                    <Image
                      src={photo.src}
                      alt={photo.alt}
                      fill
                      unoptimized={photo.src.startsWith("http")}
                      sizes="(max-width: 640px) 33vw, 380px"
                      className="object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0A2540]/70 via-transparent to-transparent opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
                  </button>
                ))}
              </GalleryCol>
            </GalleryContainer>
          </ContainerSticky>
        </ContainerScroll>
      </section>

      <TickerRibbon />

      {/* ========================================================= */}
      {/* 3. FEATURED REELS & MOTION GALLERY (CircularGallery)      */}
      {/* ========================================================= */}
      <CircularGallery />

      {/* ========================================================= */}
      {/* 4. FULL PHOTO ARCHIVE GRID (CLICK TO ZOOM)                */}
      {/* ========================================================= */}
      <section className="mx-auto w-full max-w-7xl px-4 py-12 sm:px-6 sm:py-20 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6">
          <div>
            <span className="text-[11px] sm:text-xs font-bold tracking-[0.18em] uppercase text-[#2E7D32]">
              Field Archive
            </span>
            <h2 className="mt-2 font-outfit text-2xl sm:text-4xl font-bold tracking-tight text-[#0A2540]">
              {selectedAlbum ? selectedAlbum : "Event & Activity Folders"}
            </h2>
          </div>
          {selectedAlbum ? (
            <button
              type="button"
              onClick={() => setSelectedAlbum(null)}
              className="inline-flex items-center gap-2 self-start sm:self-auto rounded-full border border-[#D9D3C5] bg-white px-4 py-2 text-xs font-semibold text-[#0A2540] hover:bg-slate-50 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to All Folders
            </button>
          ) : (
            <p className="text-sm text-[#43474F] max-w-md">
              Select a folder to browse photographs from each UNIHOPE initiative.
            </p>
          )}
        </div>

        {!selectedAlbum ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {folderGroups.map((folder) => (
              <button
                key={folder.name}
                type="button"
                onClick={() => setSelectedAlbum(folder.name)}
                className="group relative overflow-hidden rounded-2xl border border-[#D9D3C5] bg-white text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg cursor-pointer"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0A2540]">
                  <Image
                    src={folder.cover.src}
                    alt={folder.name}
                    fill
                    unoptimized={folder.cover.src.startsWith("http")}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A2540]/80 via-[#0A2540]/20 to-transparent" />
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-full bg-[#0A2540]/90 backdrop-blur-sm px-3 py-1 text-[11px] font-bold text-[#EAA945]">
                    <FolderOpen className="h-3.5 w-3.5" />
                    {folder.count} {folder.count === 1 ? "Photo" : "Photos"}
                  </span>
                </div>
                <div className="flex items-center justify-between px-5 py-4 gap-3">
                  <div>
                    <h3 className="font-outfit text-lg font-bold text-[#0A2540]">
                      {folder.name}
                    </h3>
                    <p className="text-xs text-[#43474F] mt-0.5">
                      Open folder to view all {folder.count} photos
                    </p>
                  </div>
                  <ArrowUpRight className="h-5 w-5 shrink-0 text-[#2E7D32] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </button>
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            {visibleArchivePhotos.map((photo) => (
              <button
                key={photo.id}
                type="button"
                onClick={() => openLightbox(photo.id)}
                className="group relative overflow-hidden rounded-2xl border border-[#D9D3C5] bg-white text-left shadow-xs transition duration-300 hover:-translate-y-1 hover:shadow-lg cursor-pointer"
              >
                <div className="relative aspect-[4/3] w-full overflow-hidden bg-[#0A2540]">
                  <Image
                    src={photo.src}
                    alt={photo.alt}
                    fill
                    unoptimized={photo.src.startsWith("http")}
                    sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 400px"
                    className="object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <span className="absolute top-3 left-3 rounded-full bg-[#0A2540]/85 backdrop-blur-sm px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-[#EAA945]">
                    {photo.album || photo.tag}
                  </span>
                </div>
                <div className="flex items-center justify-between px-5 py-4 gap-3">
                  <div className="min-w-0">
                    <span className="block font-outfit text-base font-semibold text-[#0A2540] truncate">
                      {photo.caption}
                    </span>
                    {photo.description && (
                      <span className="mt-0.5 block text-xs text-[#43474F] line-clamp-1">
                        {photo.description}
                      </span>
                    )}
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[#2E7D32] transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </button>
            ))}
          </div>
        )}
      </section>

      {/* ========================================================= */}
      {/* 4. PRE-FOOTER CTA                                         */}
      {/* ========================================================= */}
      <section className="mx-auto w-full max-w-7xl px-4 pb-16 sm:px-6 lg:px-8">
        <div className="rounded-[2rem] bg-[#0A2540] p-8 sm:p-14 text-center text-white shadow-xl">
          <h2 className="font-outfit text-2xl sm:text-4xl font-bold">
            Be part of the next chapter
          </h2>
          <p className="mt-3 text-sm sm:text-base text-white/80 max-w-xl mx-auto">
            Join UNIHOPE Foundation as a volunteer or supporter and help create
            more moments of dignity and hope across Chennai.
          </p>
          <div className="mt-7 flex flex-col sm:flex-row items-center justify-center gap-3.5">
            <Link
              href="/donate"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-full bg-[#EAA945] px-8 py-3.5 text-sm font-bold text-[#0A2540] shadow-md transition hover:bg-[#dc9b36]"
            >
              Donate Now
            </Link>
            <Link
              href="/volunteer"
              className="w-full sm:w-auto inline-flex items-center justify-center rounded-full border border-white/40 bg-white/10 px-8 py-3.5 text-sm font-semibold text-white transition hover:bg-white hover:text-[#0A2540]"
            >
              Become a Volunteer
              <ArrowUpRight className="ml-1.5 h-4 w-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* ========================================================= */}
      {/* 5. LIGHTBOX MODAL                                         */}
      {/* ========================================================= */}
      {selectedIdx !== null && photos[selectedIdx] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={photos[selectedIdx].caption}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
          onClick={closeLightbox}
        >
          <button
            type="button"
            onClick={closeLightbox}
            aria-label="Close gallery preview"
            className="absolute top-4 right-4 z-50 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handlePrev();
            }}
            aria-label="Previous image"
            className="absolute left-3 sm:left-6 z-50 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 cursor-pointer"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>

          <div
            className="relative max-h-[82vh] w-full max-w-4xl overflow-hidden rounded-2xl bg-[#0A2540]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-[65vh] sm:h-[75vh] w-full">
              <Image
                src={photos[selectedIdx].src}
                alt={photos[selectedIdx].alt}
                fill
                unoptimized={photos[selectedIdx].src.startsWith("http")}
                sizes="100vw"
                className="object-contain"
              />
            </div>
            <div className="flex items-center justify-between bg-[#0A2540] px-5 py-3.5 text-white border-t border-white/10">
              <div>
                <p className="font-outfit text-base font-semibold">
                  {photos[selectedIdx].caption}
                </p>
                <p className="text-xs text-[#EAA945]">
                  {photos[selectedIdx].album || photos[selectedIdx].tag}
                </p>
              </div>
              <span className="text-xs text-white/70">
                {selectedIdx + 1} / {photos.length}
              </span>
            </div>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleNext();
            }}
            aria-label="Next image"
            className="absolute right-3 sm:right-6 z-50 flex h-11 w-11 items-center justify-center rounded-full bg-white/15 text-white transition hover:bg-white/25 cursor-pointer"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        </div>
      )}
    </div>
  );
}

export default Gallery;
