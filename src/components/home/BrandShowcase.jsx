import { useState } from "react";
import { Link } from "react-router-dom";
import { useCatalogStore } from "../../context/catalogStore";
import { slugify } from "../../utils/slugify";
import { brandLogos } from "../../data/brandLogos";

const PALETTE = ["#005F33", "#8B5E34", "#B45309", "#166534", "#7C2D12", "#0369A1", "#BE185D"];

function initials(name) {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function colorFor(name) {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return PALETTE[Math.abs(hash) % PALETTE.length];
}

export default function BrandShowcase() {
  const brands = useCatalogStore((s) => s.brands);
  const [all, setAll] = useState(false);
  const topBrands = all ? brands : brands.slice(0, 16);

  if (topBrands.length === 0) return null;

  return (
    <section className="bg-ayur-cream/40 border-y border-gray-100 py-10">
      <div className="container-px max-w-7xl mx-auto">
        <div className="flex items-center justify-between mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-800">Shop by Brand</h2>
            <p className="text-sm text-gray-500">
              {brands.length} authentic Ayurvedic brands, all genuine
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-4 lg:grid-cols-8 gap-3 sm:gap-4">
          {topBrands.map((b) => {
            const slug = b.slug || slugify(b.name);
            const logo = brandLogos[slug];
            return (
              <Link
                key={b.id}
                to={`/brand/${slug}`}
                className="flex flex-col items-center gap-1.5 group"
              >
                <div className="w-full h-16 sm:h-20 rounded-xl bg-white border border-gray-100 flex items-center justify-center p-2.5 group-hover:shadow-md group-hover:-translate-y-0.5 transition shadow-card overflow-hidden">
                  {logo ? (
                    <img src={logo} alt={b.name} loading="lazy" className="max-w-full max-h-full object-contain" />
                  ) : (
                    <span
                      className="w-11 h-11 sm:w-12 sm:h-12 rounded-full flex items-center justify-center font-bold text-white text-sm"
                      style={{ backgroundColor: colorFor(b.name) }}
                      aria-hidden="true"
                    >
                      {initials(b.name)}
                    </span>
                  )}
                </div>
                <span className="text-[10px] sm:text-xs font-medium text-center text-gray-600 leading-tight line-clamp-2">
                  {b.name}
                </span>
              </Link>
            );
          })}
        </div>
        {brands.length > 16 && (
          <div className="text-center mt-5">
            <button
              type="button"
              onClick={() => setAll((v) => !v)}
              className="text-sm font-semibold text-ayur-green hover:underline"
            >
              {all ? "Show fewer brands" : `Show all ${brands.length} brands`}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
