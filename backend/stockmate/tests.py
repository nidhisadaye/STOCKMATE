import json

from django.contrib.auth import get_user_model
from django.test import Client, TestCase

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


class InventoryApiTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="inventory-demo",
            password="test-password",
        )
        self.client = Client()
        self.client.force_login(self.user)

    def post_json(self, path, body, client=None):
        return (client or self.client).post(
            path,
            data=json.dumps(body),
            content_type="application/json",
        )

    def test_inventory_requires_authenticated_session(self):
        response = Client().get("/api/auth/inventory/products/")
        self.assertEqual(response.status_code, 401)

    def test_product_crud_and_validation(self):
        category = Category.objects.create(category_name="Staples")
        supplier = Supplier.objects.create(supplier_name="Local supplier")
        payload = {
            "product_id": 1001,
            "product_name": "Rice",
            "category_id": category.category_id,
            "supplier_id": supplier.supplier_id,
            "price": "12.50",
            "quantity": 8,
            "description": "Test product",
        }

        created = self.post_json("/api/auth/inventory/products/", payload)
        self.assertEqual(created.status_code, 201, created.content)
        self.assertEqual(created.json()["product_id"], 1001)

        read = self.client.get("/api/auth/inventory/products/1001/")
        self.assertEqual(read.status_code, 200)
        self.assertEqual(read.json()["category_id"], category.category_id)

        replacement = {**payload, "description": "Replaced product"}
        replaced = self.client.put(
            "/api/auth/inventory/products/1001/",
            data=json.dumps(replacement),
            content_type="application/json",
        )
        self.assertEqual(replaced.status_code, 200, replaced.content)
        self.assertEqual(replaced.json()["description"], "Replaced product")

        updated = self.post_json(
            "/api/auth/inventory/products/1001/",
            {"quantity": 3},
        )
        self.assertEqual(updated.status_code, 405)
        updated = self.client.patch(
            "/api/auth/inventory/products/1001/",
            data=json.dumps({"quantity": 3}),
            content_type="application/json",
        )
        self.assertEqual(updated.status_code, 200, updated.content)
        self.assertEqual(updated.json()["quantity"], 3)

        invalid = self.post_json(
            "/api/auth/inventory/products/",
            {"product_id": 1002, "product_name": "Invalid", "category_id": 9999},
        )
        self.assertEqual(invalid.status_code, 400)
        self.assertFalse(Product.objects.filter(product_id=1002).exists())

        deleted = self.client.delete("/api/auth/inventory/products/1001/")
        self.assertEqual(deleted.status_code, 200)
        self.assertFalse(Product.objects.filter(product_id=1001).exists())

    def test_inventory_mutations_require_csrf(self):
        client = Client(enforce_csrf_checks=True)
        client.force_login(self.user)
        payload = {
            "category_id": 1,
            "category_name": "CSRF check",
            "status": "",
        }
        response = self.post_json("/api/auth/inventory/categories/", payload, client=client)
        self.assertEqual(response.status_code, 403)

        client.get("/api/auth/csrf/")
        token = client.cookies["csrftoken"].value
        response = client.post(
            "/api/auth/inventory/categories/",
            data=json.dumps(payload),
            content_type="application/json",
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(response.json()["status"], "Active")

    def test_demo_import_creates_all_schema_resources_atomically(self):
        datasets = self._small_demo_datasets()
        response = self.post_json("/api/auth/inventory/import-demo/", {"datasets": datasets})
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(Category.objects.count(), 1)
        self.assertEqual(Supplier.objects.count(), 1)
        self.assertEqual(Product.objects.count(), 1)
        self.assertEqual(DairyProduct.objects.count(), 1)
        self.assertEqual(PurchaseItem.objects.count(), 1)
        self.assertEqual(Sale.objects.count(), 1)
        self.assertEqual(SaleItem.objects.count(), 1)
        self.assertEqual(Payment.objects.count(), 1)
        self.assertEqual(StockTransaction.objects.count(), 1)

        refused = self.post_json("/api/auth/inventory/import-demo/", {"datasets": datasets})
        self.assertEqual(refused.status_code, 409)

    def test_demo_import_rolls_back_invalid_relationships(self):
        datasets = self._small_demo_datasets()
        datasets["products"][0]["category_id"] = 9999
        response = self.post_json("/api/auth/inventory/import-demo/", {"datasets": datasets})
        self.assertEqual(response.status_code, 400)
        self.assertEqual(Category.objects.count(), 0)
        self.assertEqual(Supplier.objects.count(), 0)

    def test_all_resources_support_read_patch_and_delete(self):
        response = self.post_json(
            "/api/auth/inventory/import-demo/",
            {"datasets": self._small_demo_datasets()},
        )
        self.assertEqual(response.status_code, 201, response.content)

        resources = [
            ("categories", 1, {"category_name": "Patched category"}),
            ("suppliers", 1, {"supplier_name": "Patched supplier"}),
            ("customers", 1, {"customer_name": "Patched customer"}),
            ("employees", 1, {"First_Name": "Patched"}),
            ("warehouses", 1, {"WarehouseName": "Patched warehouse"}),
            ("products", 10, {"description": "Patched product"}),
            ("dairy-products", 20, {"Product_Name": "Patched milk"}),
            ("purchase-items", 30, {"quantity": 2}),
            ("sales", 40, {"invoice_number": "INV-PATCHED"}),
            ("sale-items", 50, {"Product_Name": "Patched rice"}),
            ("payments", 60, {"Remarks": "Patched payment"}),
            ("stock-transactions", 70, {"Remarks": "Patched movement"}),
        ]
        for resource, identifier, patch in resources:
            path = f"/api/auth/inventory/{resource}/{identifier}/"
            self.assertEqual(self.client.get(f"/api/auth/inventory/{resource}/").status_code, 200)
            self.assertEqual(self.client.get(path).status_code, 200)
            response = self.client.patch(
                path,
                data=json.dumps(patch),
                content_type="application/json",
            )
            self.assertEqual(response.status_code, 200, (resource, response.content))
            self.assertEqual(response.json()[next(iter(patch))], next(iter(patch.values())))

        delete_order = [
            ("stock-transactions", 70),
            ("sale-items", 50),
            ("purchase-items", 30),
            ("sales", 40),
            ("payments", 60),
            ("dairy-products", 20),
            ("products", 10),
            ("warehouses", 1),
            ("employees", 1),
            ("customers", 1),
            ("suppliers", 1),
            ("categories", 1),
        ]
        for resource, identifier in delete_order:
            response = self.client.delete(f"/api/auth/inventory/{resource}/{identifier}/")
            self.assertEqual(response.status_code, 200, (resource, response.content))

    def _small_demo_datasets(self):
        return {
            "categories": [{"category_id": 1, "category_name": "Staples"}],
            "suppliers": [{"supplier_id": 1, "supplier_name": "Supplier"}],
            "customers": [{"customer_id": 1, "customer_name": "Customer"}],
            "employees": [{"Employee_ID": 1, "First_Name": "Test"}],
            "warehouses": [{"WarehouseID": 1, "WarehouseName": "Warehouse"}],
            "products": [{
                "product_id": 10,
                "product_name": "Rice",
                "category_id": 1,
                "supplier_id": 1,
                "price": "2.00",
                "quantity": 3,
            }],
            "dairy-products": [{
                "Product_ID": 20,
                "Product_Name": "Milk",
                "Category_ID": 1,
                "Supplier_ID": 1,
                "Purchase_Price": "1.00",
                "Selling_Price": "2.00",
                "Quantity": 2,
                "Expiry_Date": "2026-12-30",
            }],
            "purchase-items": [{
                "purchase_item_id": 30,
                "purchase_id": 1,
                "product_id": 10,
                "quantity": 1,
                "unit_cost": "2.00",
                "line_total": "2.00",
            }],
            "sales": [{
                "sale_id": 40,
                "customer_id": 1,
                "employee_id": 1,
                "warehouse_id": 1,
                "sale_date": "2026-12-16",
                "invoice_number": "INV-TEST",
                "subtotal": "2.00",
                "total_amount": "2.00",
            }],
            "sale-items": [{
                "Sale_Item_ID": 50,
                "Sales_ID": 40,
                "Product_ID": 10,
                "Product_Name": "Rice",
                "Quantity": 1,
                "Unit_Price": "2.00",
                "Discount": "0.00",
                "Total_Amount": "2.00",
            }],
            "payments": [{
                "Payment_ID": 60,
                "Customer_id": 1,
                "Payment_Date": "2026-12-16",
                "Payment_Amount": "2.00",
                "Payment_Method": "Cash",
                "Payment_Status": "Paid",
            }],
            "stock-transactions": [{
                "TransactionID": 70,
                "ProductID": 10,
                "WarehouseID": 1,
                "TransactionType": "IN",
                "Quantity": 1,
                "TransactionDate": "2026-12-16",
            }],
        }
