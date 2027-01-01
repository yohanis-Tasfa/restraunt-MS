export function getSampleCategories(restaurantId: string) {
  return [
    {
      name: "Traditional Meat (Tibs & Kitfo)",
      description:
        "Authentic Ethiopian meat dishes prepared with niter kibbeh and spices",
      sortOrder: 1,
      restaurantId,
      isActive: true,
    },
    {
      name: "Fasting & Veggie (Tsom)",
      description:
        "Traditional Ethiopian vegan and fasting-friendly stews, shiro, and beyaynetu",
      sortOrder: 2,
      restaurantId,
      isActive: true,
    },
    {
      name: "Burgers",
      description: "Single, double, special, chicken, and fasting burgers",
      sortOrder: 3,
      restaurantId,
      isActive: true,
    },
    {
      name: "Pizza",
      description: "Special, beef, chicken, tuna, and vegetable pizzas",
      sortOrder: 4,
      restaurantId,
      isActive: true,
    },
    {
      name: "Sandwiches, Shawarma & Wraps",
      description: "Shawarma, burritos, sandwiches, sambusas, and chips",
      sortOrder: 5,
      restaurantId,
      isActive: true,
    },
    {
      name: "Breakfast",
      description:
        "Chechebsa, special foul, enkulal firfir, and morning favorites",
      sortOrder: 6,
      restaurantId,
      isActive: true,
    },
    {
      name: "Hot Drinks",
      description:
        "Buna, macchiato, latte, spiced tea, ginger tea, and hot chocolate",
      sortOrder: 7,
      restaurantId,
      isActive: true,
    },
    {
      name: "Soft Drinks & Cold Drinks",
      description:
        "Coca-Cola, Sprite, Fanta, Mirinda, Ambo, water, and fresh juices",
      sortOrder: 8,
      restaurantId,
      isActive: true,
    },
  ];
}

export function parseMenuImportContent(content: string, fileExtension: string): any[] {
  if (fileExtension === "json") {
    const parsed = JSON.parse(content);
    return Array.isArray(parsed) ? parsed : [parsed];
  }

  const lines = content.split("\n").filter((line) => line.trim());
  const headers = lines[0].split(",").map((h) => h.trim());

  return lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim());
    const item: any = {};
    headers.forEach((header, index) => {
      item[header] = values[index];
    });
    return item;
  });
}
