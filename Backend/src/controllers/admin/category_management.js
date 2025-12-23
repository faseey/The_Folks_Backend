const prisma = require("../../config/database");

async function getCategories(req, res) {
  try {
    const categories = await prisma.category.findMany({
      include:{
        size_group:{
          include:{
            sizes:{
              select:{
                size_id:true, value:true
              }
            }
          }
        }
      }
    });

    return res.status(200).json({
      categories,
    });
  } catch (error) {
    console.log(error, "in getitng cart");
    return res
      .status(500)
      .json({ error: "Server error - failed ffetching cergoriest" });
  }
}
async function updateDiscount(req, res) {
  console.log(req.body)
  try {
    const { category_id, discount_percentage } = req.body;
    if (category_id==null || discount_percentage==null) {
      return res.status(400).json({ error: "category  or discount % is missing" });
    }
    if(discount_percentage <0 || discount_percentage>100){
      return res.status(400).json({ error: "invalid discount percentage" });
    }
    const existing = await prisma.category.findUnique({
      where: { category_id },
    });

    if (existing.discount_percentage === discount_percentage) {
      return res
        .status(400)
        .json({ error: "Discount percentage  is already set to this value" });
    }

    const category = await prisma.category.update({
      where: {
        category_id,
      },
      data: {
        discount_percentage,
      },
    });
    await prisma.Product.updateMany({
      where:{
          category_id:category_id  
      },
      data:{
        discount_percentage
      }
      
    })
    return res.status(200).json({
      "Category discount is uptaded and applied to products ":category
    });
  } catch (error) {
    console.log(error, "error in updating discount");
    return res.status(500).json({
      error: "server error- failed updating discount",
    });
  }
}
async function updateSizeGroup(req, res) {
  try {
    const { category_id, size_group_id } = req.body;
    if (!category_id || !size_group_id) {
      return res
        .status(400)
        .json({ error: "category id  pr size gorup id is missing" });
    }
    const existing = await prisma.category.findUnique({
      where: { category_id },
    });

    if (existing.size_group_id === size_group_id) {
      return res
        .status(400)
        .json({ error: "Size group is already set to this value" });
    }

    const category = await prisma.category.update({
      where: {
        category_id,
      },
      data: {
        size_group_id,
      },
    });
        await prisma.Product.updateMany({
      where:{
          category_id:category_id  
      },
      data:{
        size_group_id
      }
      
    })
    return res.status(200).json({
      category,
    });
  } catch (error) {
    console.log(error, "error in updating discount");
    return res.status(500).json({
      error: "server error- failed updating discount",
    });
  }
}
async function createCategory(req, res) {
  try {
    const { name, discount_percentage, size_group_id } = req.body;
    if (!name || !size_group_id) {
      return res
        .status(400)
        .json({ errpr: "category name or size group is missing" });
    }
    const existing = await prisma.category.findUnique({
      where: { name: name },
    });

    if (existing) {
      return res.status(400).json({ error: "Category already exists" });
    }
    const newcategory = await prisma.category.create({
      data: {
        name,
        discount_percentage: discount_percentage ?? 0,
        size_group_id,
      },
    });
    return res.json({
      newcategory,
    });
  } catch (error) {
    console.log(error, "error in creating category");
    return res.status(500).json({
      error: "server error- failed creating category",
    });
  }
}

module.exports = {
  getCategories,
  updateDiscount,
  createCategory,
  updateSizeGroup,
};
