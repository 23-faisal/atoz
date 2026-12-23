import { useEffect, useState, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { ChevronDown } from "lucide-react";
import { FaFilter } from "react-icons/fa";
import { Label } from "../ui/label";
import { Button } from "../ui/button";
import { MAX_PRICE } from "@/lib/productQuery";

const DEFAULT_CATEGORIES = ["Top Wear", "Bottom Wear"];
const DEFAULT_COLORS = [
  "Red",
  "Blue",
  "Black",
  "Green",
  "Yellow",
  "Gray",
  "White",
  "Pink",
  "Beige",
  "Navy",
];
const DEFAULT_SIZES = ["XS", "S", "M", "L", "XL", "XXL"];
const DEFAULT_GENDERS = ["Men", "Women"];
const DEFAULT_BRANDS = [
  "Urban Threads",
  "Modern Fit",
  "Street Style",
  "Beach Breeze",
  "Fashionista",
  "ChickStyle",
];
const DEFAULT_MATERIALS = ["Cotton", "Linen", "Wool"];

const FilterSection = ({ title, children }) => {
  const [open, setOpen] = useState(false);
  const panelId = `filter-section-${title.toLowerCase()}`;

  return (
    <div className="border-b border-slate-200 py-3">
      <div className="flex items-center justify-between gap-3">
        <h4 className="text-lg font-medium text-slate-800">{title}</h4>
        <button
          type="button"
          onClick={() => setOpen((isOpen) => !isOpen)}
          aria-expanded={open}
          aria-controls={panelId}
          aria-label={`Toggle ${title}`}
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-slate-300 text-slate-700 transition-colors hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-hello-red focus-visible:ring-offset-2"
        >
          <ChevronDown
            className={`h-4 w-4 transition-transform ${
              open ? "rotate-180" : ""
            }`}
            aria-hidden="true"
          />
        </button>
      </div>
      {open ? (
        <div id={panelId} className="mt-3">
          {children}
        </div>
      ) : null}
    </div>
  );
};

const resolveOptions = (
  facets,
  key,
  fallback,
  selected = [],
  seenOptions = {}
) => {
  const options = facets?.[key];
  const facetValues = Array.isArray(options)
    ? options.map((option) => option.value)
    : [];
  const previousValues = seenOptions[key];
  let values;

  if (facetValues.length > 0) {
    if (Array.isArray(previousValues) && previousValues.length > 0) {
      values = [...previousValues];

      facetValues.forEach((value) => {
        if (!values.includes(value)) {
          values.push(value);
        }
      });
    } else {
      values = facetValues;
    }

    seenOptions[key] = values;
  } else {
    values = Array.isArray(previousValues)
      ? [...previousValues]
      : [...fallback];
  }

  selected.forEach((value) => {
    if (value && !values.includes(value)) {
      values.push(value);
    }
  });

  return values;
};

const getFacetCount = (facets, key, value) => {
  const options = facets?.[key];

  if (!Array.isArray(options)) {
    return null;
  }

  return options.find((option) => option.value === value)?.count ?? 0;
};

const productCountLabel = (count) =>
  `${count} ${count === 1 ? "product" : "products"}`;

const optionLabel = (facets, key, value) => {
  const count = getFacetCount(facets, key, value);

  return count === null
    ? undefined
    : `${value}, ${productCountLabel(count)}`;
};

const FilterSidebar = ({ facets } = {}) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [open, setOpen] = useState(false);
  const sidebarRef = useRef(null);
  const backdropRef = useRef(null); // To handle backdrop click
  const seenOptionsRef = useRef({});

  const [filters, setFilters] = useState({
    category: "",
    gender: "",
    color: "",
    size: [],
    material: [],
    brand: [],
    minPrice: 0,
    maxPrice: MAX_PRICE,
  });

  const seenOptions = seenOptionsRef.current;
  const categories = resolveOptions(
    facets,
    "categories",
    DEFAULT_CATEGORIES,
    [filters.category],
    seenOptions
  );
  const colors = resolveOptions(
    facets,
    "colors",
    DEFAULT_COLORS,
    [filters.color],
    seenOptions
  );
  const sizes = resolveOptions(
    facets,
    "sizes",
    DEFAULT_SIZES,
    filters.size,
    seenOptions
  );
  const genders = resolveOptions(
    facets,
    "genders",
    DEFAULT_GENDERS,
    [filters.gender],
    seenOptions
  );
  const brands = resolveOptions(
    facets,
    "brands",
    DEFAULT_BRANDS,
    filters.brand,
    seenOptions
  );
  const materials = resolveOptions(
    facets,
    "materials",
    DEFAULT_MATERIALS,
    filters.material,
    seenOptions
  );

  const renderCount = (key, value) => {
    const count = getFacetCount(facets, key, value);

    if (count === null) {
      return null;
    }

    return (
      <span className="ml-auto text-sm text-slate-600">
        {count}
        <span className="sr-only">{count === 1 ? " product" : " products"}</span>
      </span>
    );
  };

  // Close the sidebar when clicking outside of it or on the backdrop
  useEffect(() => {
    const handleClickOutside = (event) => {
      const clickedInsideSidebar = sidebarRef.current?.contains(event.target);
      const clickedOnBackdrop = backdropRef.current?.contains(event.target);

      if (!clickedInsideSidebar && !clickedOnBackdrop) {
        setOpen(false); // Close sidebar if the click is outside
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleFilterChange = (e) => {
    const { name, value, checked, type } = e.target;

    const newFilters = { ...filters };

    if (name === "color") {
      // Toggle color selection
      newFilters.color = newFilters.color === value ? "" : value;
    } else if (type === "checkbox") {
      // Handle checkbox selection (size, material, brand)
      newFilters[name] = checked
        ? [...(newFilters[name] || []), value]
        : (newFilters[name] || []).filter((item) => item !== value);
    } else {
      // Handle radio buttons and other inputs
      newFilters[name] = value;
    }

    setFilters(newFilters);
    updateURLParams(newFilters);
  };

  const updateURLParams = (newFilters) => {
    // Keep unrelated params (such as `sort`) so the URL stays shareable.
    const params = new URLSearchParams(searchParams);

    ["category", "gender", "color"].forEach((key) => {
      if (newFilters[key]) {
        params.set(key, newFilters[key]);
      } else {
        params.delete(key);
      }
    });

    ["size", "material", "brand"].forEach((key) => {
      const values = newFilters[key] || [];

      if (values.length > 0) {
        params.set(key, values.join(","));
      } else {
        params.delete(key);
      }
    });

    const maxPrice = Number(newFilters.maxPrice);

    if (Number.isFinite(maxPrice) && maxPrice > 0 && maxPrice < MAX_PRICE) {
      params.set("maxPrice", String(maxPrice));
    } else {
      params.delete("maxPrice");
    }

    // Any filter change invalidates the current page.
    params.delete("page");

    setSearchParams(params, {
      replace: true,
      preventScrollReset: true,
    });
  };

  useEffect(() => {
    const params = Object.fromEntries([...searchParams]);

    setFilters({
      category: params.category || "",
      gender: params.gender || "",
      color: params.color || "",
      size: params.size ? params.size.split(",") : [],
      material: params.material ? params.material.split(",") : [],
      brand: params.brand ? params.brand.split(",") : [],
      minPrice: params.minPrice ? Number(params.minPrice) : 0,
      maxPrice: params.maxPrice ? Number(params.maxPrice) : MAX_PRICE,
    });
  }, [searchParams]);

  return (
    <>
      {/* Mobile Filter Button */}
      <div className="lg:hidden flex justify-center my-4">
        <Button
          variant="outline"
          className="flex items-center mx-2 w-full"
          onClick={() => setOpen(!open)}
        >
          <FaFilter />
          <span>Filters</span>
        </Button>
      </div>

      {/* Backdrop for mobile filter */}
      {open && (
        <div
          ref={backdropRef}
          className="fixed inset-0 bg-black opacity-50 z-40"
          onClick={() => setOpen(false)} // Close sidebar on backdrop click
        />
      )}

      {/* Filter Sidebar (Mobile & Desktop) */}
      <div
        ref={sidebarRef}
        className={`fixed top-0 left-0 w-64 h-full bg-white  z-50 transform transition-transform duration-300 lg:relative lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        } lg:block overflow-y-auto`}
      >
        <div className="p-4 space-y-4">
          <h3 className="text-xl font-medium text-slate-800 mb-4">Filters</h3>

          {/* Category Filter */}
          <div className="pb-3 border-b border-slate-200">
            <Label className="mb-2 text-xl">Category</Label>
            {categories.map((category) => (
              <label
                key={category}
                className="flex items-center my-2 cursor-pointer"
              >
                <input
                  type="radio"
                  name="category"
                  value={category}
                  aria-label={optionLabel(facets, "categories", category)}
                  onChange={handleFilterChange}
                  checked={filters.category === category}
                  className="mr-2"
                />
                <span className="text-gray-700">{category}</span>
                {renderCount("categories", category)}
              </label>
            ))}
          </div>

          {/* Gender Filter */}
          <div className="pb-3 border-b border-slate-200">
            <Label className="mb-2 text-xl">Gender</Label>
            {genders.map((gender) => (
              <label
                key={gender}
                className="flex items-center my-2 cursor-pointer"
              >
                <input
                  type="radio"
                  name="gender"
                  value={gender}
                  aria-label={optionLabel(facets, "genders", gender)}
                  onChange={handleFilterChange}
                  checked={filters.gender === gender}
                  className="mr-2"
                />
                <span className="text-gray-700">{gender}</span>
                {renderCount("genders", gender)}
              </label>
            ))}
          </div>

          {/* Color Filter */}
          <FilterSection title="Colors">
            <div className="flex flex-wrap gap-2">
              {colors.map((color) => {
                const colorLabel = optionLabel(facets, "colors", color) ?? color;

                return (
                  <div
                    key={color}
                    className="flex flex-col items-center gap-1"
                  >
                    <button
                      type="button"
                      name="color"
                      value={color}
                      aria-label={colorLabel}
                      title={colorLabel}
                      aria-pressed={filters.color === color}
                      onClick={() =>
                        handleFilterChange({
                          target: { name: "color", value: color },
                        })
                      }
                      className={`w-8 h-8 mt-2 rounded-full border ${
                        filters.color === color
                          ? "border-blue-500 border-4"
                          : "border-gray-300"
                      } cursor-pointer transition hover:scale-105`}
                      style={{ backgroundColor: color.toLowerCase() }}
                    ></button>
                    {getFacetCount(facets, "colors", color) !== null && (
                      <span
                        className="text-sm text-slate-600"
                        aria-hidden="true"
                      >
                        {getFacetCount(facets, "colors", color)}
                      </span>
                    )}
                  </div>
                );
              })}
            </div>
          </FilterSection>

          {/* Size Filter */}
          <FilterSection title="Sizes">
            {sizes.map((size) => (
              <label
                key={size}
                className="flex items-center my-2 cursor-pointer"
              >
                <input
                  type="checkbox"
                  name="size"
                  value={size}
                  aria-label={optionLabel(facets, "sizes", size)}
                  onChange={handleFilterChange}
                  checked={filters.size.includes(size)}
                  className="mr-2"
                />
                <span>{size}</span>
                {renderCount("sizes", size)}
              </label>
            ))}
          </FilterSection>

          {/* Brand Filter */}
          <FilterSection title="Brand">
            {brands.map((brand) => (
              <label
                key={brand}
                className="flex items-center my-2 cursor-pointer"
              >
                <input
                  type="checkbox"
                  name="brand"
                  value={brand}
                  aria-label={optionLabel(facets, "brands", brand)}
                  onChange={handleFilterChange}
                  checked={filters.brand.includes(brand)}
                  className="mr-2"
                />
                <span>{brand}</span>
                {renderCount("brands", brand)}
              </label>
            ))}
          </FilterSection>

          {/* Material Filter */}
          <FilterSection title="Material">
            {materials.map((material) => (
              <label
                key={material}
                className="flex items-center my-2 cursor-pointer"
              >
                <input
                  type="checkbox"
                  name="material"
                  value={material}
                  aria-label={optionLabel(facets, "materials", material)}
                  onChange={handleFilterChange}
                  checked={filters.material.includes(material)}
                  className="mr-2"
                />
                <span>{material}</span>
                {renderCount("materials", material)}
              </label>
            ))}
          </FilterSection>

          {/* Price Range Filter */}
          <div>
            <Label htmlFor="price-range" className="mb-2 text-xl">
              Price Range
            </Label>
            <input
              id="price-range"
              type="range"
              name="maxPrice"
              min={0}
              max={MAX_PRICE}
              step={100}
              value={filters.maxPrice}
              onChange={handleFilterChange}
              className="w-full h-2 bg-gray-300 rounded-lg appearance-none cursor-pointer"
            />
            <div className="flex justify-between text-slate-600 mt-2">
              <span>$0</span>
              <span>${filters.maxPrice}</span>
              <span>${MAX_PRICE}</span>
            </div>
          </div>
        </div>
      </div>
    </>
  );
};

export default FilterSidebar;
