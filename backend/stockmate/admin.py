from django.contrib import admin

# Register your models here.
from .models import (
    Category,
    Customer,
    DairyProduct,
    Employee,
    Payment,
    Product,
    PurchaseItem,
    Sale,
    SaleItem,
    StockTransaction,
    Supplier,
    Warehouse,
)

admin.site.register([
    Category,
    Supplier,
    Product,
    Customer,
    Employee,
    Warehouse,
    DairyProduct,
    PurchaseItem,
    Sale,
    SaleItem,
    Payment,
    StockTransaction,
])