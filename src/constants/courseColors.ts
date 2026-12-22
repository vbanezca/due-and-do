export const COURSE_COLORS = [
    //Row 1 (Blues and Aquas)
    { id: "cerulean", label: "Cerulean Sky" },
    { id: "periwinkle", label: "Periwinkle Dusk" },
    { id: "glacier", label: "Glacier Aqua" },
    { id: "seafoam", label: "Seafoam Teal" },

    //Row 2 (Greens and Gold)
    { id: "celadon", label: "Celadon Leaf" },
    { id: "sage", label: "Morning Sage" },
    { id: "lichen", label: "Sunlit Lichen" },
    { id: "citrine", label: "Citrine Gold" },

    //Row 3 (Honey, apricot and earthy)
    { id: "honey", label: "Warm Honey" },
    { id: "apricot", label: "Peach Apricot" },
    { id: "coral", label: "Coral Blossom" },
    { id: "terracotta", label: "Terracotta Clay" },

    //Row 4 (roses and twilight)
    { id: "rose", label: "Rose Quartz" },
    { id: "mauve", label: "Dusty Mauve" },
    { id: "amethyst", label: "Misty Amethyst" },
    { id: "iris", label: "Twilight Iris" },
] as const;

export type CourseColorId = (typeof COURSE_COLORS)[number]["id"];

export function resolveCourseColor(value: string): CourseColorId {
    const normalized = value.trim().toLowerCase();
    const match = COURSE_COLORS.find((color) => color.id === normalized);
    return match?.id ?? "cerulean";
}
