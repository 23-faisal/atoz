import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useSearchParams } from "react-router-dom";

// Labels must match the backend sort direction (see getAllProduct.controller.js).
const SORT_OPTIONS = [
  { value: "default", label: "Default" },
  { value: "priceAsc", label: "Price: Low To High" },
  { value: "priceDesc", label: "Price: High To Low" },
  { value: "popularity", label: "Top Rated" },
];

const SortOptions = () => {
  const [searchParams, setSearchParams] = useSearchParams();

  // Get the existing sort parameter from URL (default to "default" if not set)
  const selectedSortOption = searchParams.get("sort") || "default";

  const handleSortChange = (value) => {
    const newParams = new URLSearchParams(searchParams);

    if (value === "default") {
      newParams.delete("sort");
    } else {
      newParams.set("sort", value);
    }

    // A new sort order invalidates the current page.
    newParams.delete("page");

    setSearchParams(newParams, {
      replace: true,
      preventScrollReset: true,
    });
  };

  return (
    <div className="flex items-center justify-end mb-4">
      <Select value={selectedSortOption} onValueChange={handleSortChange}>
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="Default" />
        </SelectTrigger>
        <SelectContent>
          <SelectGroup>
            {SORT_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                {option.label}
              </SelectItem>
            ))}
          </SelectGroup>
        </SelectContent>
      </Select>
    </div>
  );
};

export default SortOptions;
