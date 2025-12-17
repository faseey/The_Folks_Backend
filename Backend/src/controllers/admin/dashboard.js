const prisma = require("../../config/database");

async function getDashboard(req, res) {
  try {
    const totalProductsSold = await prisma.orderItem.aggregate({
      _sum: {
        quantity: true,
      },
    });
    console.log("total products sold", totalProductsSold);
    const totalRevenue = await prisma.order.aggregate({
      _sum: {
        total_amount: true,
      },
    });
    console.log("total revenue", totalRevenue);

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    console.log(startOfToday, "start");

    const onedayRevenue = await prisma.order.aggregate({
      _sum: {
        total_amount: true,
      },
      where: {
        placed_at: {
          gte: startOfToday,
        },
      },
    });
    console.log("revenue of today", onedayRevenue);

    const onedayProductSold = await prisma.orderItem.aggregate({
      _sum: {
        quantity: true,
      },
      where: {
        order: {
          placed_at: {
            gte: startOfToday,
          },
        },
      },
    });
    console.log("product sold today", onedayProductSold);

    const top5LowStock = await prisma.$queryRaw`
  SELECT pv.*, p.name, p.description, p.sku,pi.url
  FROM "ProductVariant" pv
  JOIN "Product" p ON pv.product_id = p.product_id
  LEFT JOIN "ProductImage" pi ON pi.product_id = p.product_id
  ORDER BY (pv.stock::decimal / pv.totalStock,0) ASC
  LIMIT 5
`;
const lowStock = await prisma.productVariant.findMany({
    where: {
        stock: {
            lt:5
        }
    },
    include:{
        product:{
            select:{
                name:true,
                description:true,
                sku:true,
                images : {
                    select:{
                        url:true
                    }
                }
            }
        
        }
    }
})
return res.status(200).json({
  overview: {
    totalProductsSold: totalProductsSold._sum.quantity || 0, 
    totalRevenue: totalRevenue._sum.total_amount || 0,
    productSoldToday: onedayProductSold._sum.quantity || 0,
    revenueToday: onedayRevenue._sum.total_amount || 0,
    top5LowStock, 
    lowStock
  },
});

  } catch (error) {
    console.log(error);
    res.status(500).json({error : "server error"})
  }
}

module.exports = { getDashboard };
