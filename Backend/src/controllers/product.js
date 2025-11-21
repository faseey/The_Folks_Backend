const prisma = require("../config/database");

// Get all Products
async function getAllProducts(req, res) {
  try {
    const products = await prisma.product.findMany({
      include: { images: true, category: true }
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
    const { id } = req.params;
    const product = await prisma.product.findUnique({
      where: { product_id: parseInt(id) },
      include: { images: true, category: true }
    });
    if (!product) return res.status(404).json({ error: "Product not found" });
    res.json(product);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

// Update Product
async function updateProduct(req, res) {
  try {
    const { id } = req.params;
    const data = req.body;

    const updatedProduct = await prisma.product.update({
      where: { product_id: parseInt(id) },
      data
    });

    res.json(updatedProduct);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Server error" });
  }
}

// Delete Product
async function deleteProduct(req, res) {
  try {
    const { id } = req.params;

    await prisma.product.delete({
      where: { product_id: parseInt(id) }
    });

    res.json({ message: "Product deleted successfully" });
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
    include: { images: true, category: true },
  });
  res.json(products);
}

// Example: fetch by category
async function getProductsByCategory(req, res) {
  const { categoryId } = req.params;
  const products = await prisma.product.findMany({
    where: { category_id: parseInt(categoryId) },
    include: { images: true, category: true },
  });
  res.json(products);
}


module.exports = {
  getAllProducts,
  getProductById,
  updateProduct,
  deleteProduct,
  getProductsByGender,
  getProductsByCategory
};
