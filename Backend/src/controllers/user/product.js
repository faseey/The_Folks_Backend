const prisma = require("../../config/database");

// Get all Products
//pagination must be used
async function getAllProducts(req, res) {

  try {
    const products = await prisma.product.findMany({
      include: { images: true},
    });
    res.json(products);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

// Get single Product
async function getProductById(req, res) {
  try {
    const { sku } = req.params;
    const product = await prisma.product.findUnique({
      where: { sku: sku },
      include: { images: true, category: true, productVariants: {
        include:{
          size_relation:true
        }
      } },
    });
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

// Example: fetch by gender
async function getProductsByGender(req, res) {
  const { gender } = req.params;
  const products = await prisma.product.findMany({
    where: { gender },
    include: { images: true },
  });
  res.json(products);
}

async function getProductsByCategory(req, res) {
  try {
    const { name, gender } = req.params;

    // Find the category by name
    const category = await prisma.category.findUnique({
      where: { name: name }, // no parseInt needed
    });

    if (!category) {
      return res.status(404).json({ error: "Category not found" });
    }

    // Fetch all products in that category
    const products = await prisma.product.findMany({
      where: { category_id: category.category_id, gender: gender },
      include: {
        images: true,
        productVariants: false,
        category: false,
      },
    });

    res.json(products);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Something went wrong" });
  }
}
async function getDiscountedProducts(req, res) {
  try {
    const { 
      page = 1, 
      limit = 50, 
      minDiscount = 0,
      gender,
      category 
    } = req.query;

    // Calculate pagination
    const pageNumber = parseInt(page);
    const limitNumber = parseInt(limit);
    const minDiscountNumber = parseInt(minDiscount);
    const skip = (pageNumber - 1) * limitNumber;

    // Build where clause
    const where = {
      discount_percentage: {
        not: null,
        gte: minDiscountNumber > 0 ? minDiscountNumber : 1,
      },
    };

    // Add gender filter if provided
    if (gender) {
      const validGenders = ['men', 'women'];
      if (!validGenders.includes(gender.toLowerCase())) {
        return res.status(400).json({
          message: "Invalid gender value",
          error: "Gender must be one of: male, female, unisex"
        });
      }
      where.gender = gender
    }

    // Add category filter if provided
    if (category) {
      const categoryData = await prisma.category.findUnique({
        where: { name: category },
      });

      if (!categoryData) {
        return res.status(404).json({ 
          message: "Category not found",
          error: `No category found with name: ${category}`
        });
      }

      where.category_id = categoryData.category_id;
    }

    // Fetch products
    const [products, totalCount] = await Promise.all([
      prisma.product.findMany({
        where,
        include: {
          images: true,
          category: true,
        },
        skip,
        take: limitNumber,
        orderBy: {
          discount_percentage: 'desc',
        },
      }),
      prisma.product.count({ where }),
    ]);

    // Calculate pagination metadata
    const totalPages = Math.ceil(totalCount / limitNumber);
    const hasNextPage = pageNumber < totalPages;
    const hasPrevPage = pageNumber > 1;

    return res.json({
      message: "Discounted products retrieved successfully",
      filters: {
        minDiscount: minDiscountNumber,
        gender: gender || null,
        category: category || null,
      },
      pagination: {
        currentPage: pageNumber,
        totalPages,
        totalProducts: totalCount,
        productsPerPage: limitNumber,
        hasNextPage,
        hasPrevPage,
      },
      products,
    });
  } catch (error) {
    console.error("Error fetching discounted products:", error);
    return res.status(500).json({
      message: "Server error",
      error: error.message,
    });
  }
}

module.exports = {
  getAllProducts,
  getProductById,
  getProductsByGender,
  getProductsByCategory,
  getDiscountedProducts
};
