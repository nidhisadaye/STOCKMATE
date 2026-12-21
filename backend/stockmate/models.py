from django.db import models

# Create your models here.


from django.db import models


class Category(models.Model):
    category_id = models.AutoField(primary_key=True)
    category_name = models.CharField(max_length=50)
    category_code = models.CharField(max_length=10, unique=True, null=True, blank=True)
    description = models.CharField(max_length=200, null=True, blank=True)
    gst_rate = models.DecimalField(max_digits=5, decimal_places=2, null=True, blank=True)
    aisle_number = models.IntegerField(null=True, blank=True)
    status = models.CharField(max_length=20, default='Active')
    created_date = models.DateField(null=True, blank=True)

    def __str__(self):
        return self.category_name


class Supplier(models.Model):
    supplier_id = models.AutoField(primary_key=True)
    supplier_name = models.CharField(max_length=100)
    contact_person = models.CharField(max_length=50, null=True, blank=True)
    phone = models.CharField(max_length=15, null=True, blank=True)
    email = models.EmailField(max_length=100, null=True, blank=True)
    address = models.CharField(max_length=200, null=True, blank=True)
    city = models.CharField(max_length=50, null=True, blank=True)
    registration_date = models.DateField(null=True, blank=True)

    def __str__(self):
        return self.supplier_name


class Product(models.Model):
    product_id = models.IntegerField(primary_key=True)
    product_name = models.CharField(max_length=50)
    category = models.ForeignKey(Category, on_delete=models.SET_NULL, null=True, blank=True)
    supplier = models.ForeignKey(Supplier, on_delete=models.SET_NULL, null=True, blank=True)
    price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    quantity = models.IntegerField(null=True, blank=True)
    description = models.CharField(max_length=100, null=True, blank=True)

    def __str__(self):
        return self.product_name


class Customer(models.Model):
    customer_id = models.IntegerField(primary_key=True)
    customer_name = models.CharField(max_length=50)
    email = models.EmailField(max_length=100, null=True, blank=True)
    phone = models.CharField(max_length=15, null=True, blank=True)
    address = models.CharField(max_length=100, null=True, blank=True)
    city = models.CharField(max_length=30, null=True, blank=True)
    customer_type = models.CharField(max_length=20, null=True, blank=True)

    def __str__(self):
        return self.customer_name


class Employee(models.Model):
    employee_id = models.IntegerField(primary_key=True)
    first_name = models.CharField(max_length=50, null=True, blank=True)
    last_name = models.CharField(max_length=50, null=True, blank=True)
    gender = models.CharField(max_length=10, null=True, blank=True)
    phone_number = models.CharField(max_length=15, null=True, blank=True)
    email_address = models.EmailField(max_length=100, null=True, blank=True)
    salary = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    joining_date = models.DateField(null=True, blank=True)

    def __str__(self):
        return f"{self.first_name} {self.last_name}"


class Warehouse(models.Model):
    warehouse_id = models.IntegerField(primary_key=True)
    warehouse_name = models.CharField(max_length=100)
    location = models.CharField(max_length=100, null=True, blank=True)
    manager_name = models.CharField(max_length=100, null=True, blank=True)
    contact_number = models.CharField(max_length=15, null=True, blank=True)
    capacity = models.IntegerField(null=True, blank=True)
    warehouse_status = models.CharField(max_length=20, null=True, blank=True)

    def __str__(self):
        return self.warehouse_name


class DairyProduct(models.Model):
    product_id = models.IntegerField(primary_key=True)
    product_name = models.CharField(max_length=100, null=True, blank=True)
    category = models.ForeignKey(
        Category,
        db_column="Category_ID",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="dairy_products",
    )
    supplier = models.ForeignKey(
        Supplier,
        db_column="Supplier_ID",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="dairy_products",
    )
    purchase_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    selling_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    quantity = models.IntegerField(null=True, blank=True)
    expiry_date = models.DateField(null=True, blank=True)

    def __str__(self):
        return self.product_name or str(self.product_id)


class PurchaseItem(models.Model):
    purchase_item_id = models.AutoField(primary_key=True)
    purchase_id = models.IntegerField()
    product = models.ForeignKey(
        Product,
        db_column="product_id",
        on_delete=models.PROTECT,
        related_name="purchase_items",
    )
    quantity = models.IntegerField()
    unit_cost = models.DecimalField(max_digits=10, decimal_places=2)
    discount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tax_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    line_total = models.DecimalField(max_digits=10, decimal_places=2)

    def __str__(self):
        return f"Purchase item {self.purchase_item_id}"


class Sale(models.Model):
    sale_id = models.AutoField(primary_key=True)
    customer = models.ForeignKey(
        Customer,
        db_column="customer_id",
        on_delete=models.PROTECT,
        related_name="sales",
    )
    employee = models.ForeignKey(
        Employee,
        db_column="employee_id",
        on_delete=models.PROTECT,
        related_name="sales",
    )
    warehouse = models.ForeignKey(
        Warehouse,
        db_column="warehouse_id",
        on_delete=models.PROTECT,
        related_name="sales",
    )
    sale_date = models.DateTimeField()
    invoice_number = models.CharField(max_length=30, unique=True, null=True, blank=True)
    subtotal = models.DecimalField(max_digits=10, decimal_places=2)
    discount_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    tax_amount = models.DecimalField(max_digits=10, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2)
    sale_status = models.CharField(max_length=20, default="Completed")

    def __str__(self):
        return self.invoice_number or f"Sale {self.sale_id}"


class SaleItem(models.Model):
    sale_item_id = models.IntegerField(primary_key=True)
    sale = models.ForeignKey(
        Sale,
        db_column="Sales_ID",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="items",
    )
    product = models.ForeignKey(
        Product,
        db_column="Product_ID",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="sale_items",
    )
    product_name = models.CharField(max_length=100, null=True, blank=True)
    quantity = models.IntegerField(null=True, blank=True)
    unit_price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    discount = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    total_amount = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)

    def __str__(self):
        return f"Sale item {self.sale_item_id}"


class Payment(models.Model):
    payment_id = models.IntegerField(primary_key=True)
    customer = models.ForeignKey(
        Customer,
        db_column="Customer_id",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="payments",
    )
    payment_date = models.DateField(null=True, blank=True)
    payment_amount = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    payment_method = models.CharField(max_length=50, null=True, blank=True)
    payment_status = models.CharField(max_length=30, null=True, blank=True)
    transaction_id = models.CharField(max_length=50, null=True, blank=True)
    remarks = models.CharField(max_length=200, null=True, blank=True)

    def __str__(self):
        return self.transaction_id or f"Payment {self.payment_id}"


class StockTransaction(models.Model):
    transaction_id = models.AutoField(primary_key=True)
    product = models.ForeignKey(
        Product,
        db_column="ProductID",
        on_delete=models.PROTECT,
        related_name="stock_transactions",
    )
    warehouse = models.ForeignKey(
        Warehouse,
        db_column="WarehouseID",
        on_delete=models.PROTECT,
        related_name="stock_transactions",
    )
    transaction_type = models.CharField(max_length=20)
    quantity = models.IntegerField()
    transaction_date = models.DateField()
    remarks = models.CharField(max_length=100, null=True, blank=True)

    def __str__(self):
        return f"{self.transaction_type} {self.quantity} on {self.transaction_date}"
