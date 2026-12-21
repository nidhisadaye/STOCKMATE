import json
from functools import wraps

from django.core.exceptions import ValidationError
from django.core.serializers.json import DjangoJSONEncoder
from django.db import IntegrityError, transaction
from django.db.models import Q, Sum
from django.http import JsonResponse
from django.utils import timezone
from django.views.decorators.http import require_http_methods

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


RESOURCES = {
    "products": (Product, {
        "product_id": "product_id",
        "product_name": "product_name",
        "category_id": "category_id",
        "supplier_id": "supplier_id",
        "price": "price",
        "quantity": "quantity",
        "description": "description",
    }),
    "categories": (Category, {
        "category_id": "category_id",
        "category_name": "category_name",
        "category_code": "category_code",
        "description": "description",
        "gst_rate": "gst_rate",
        "aisle_number": "aisle_number",
        "status": "status",
        "created_date": "created_date",
    }),
    "suppliers": (Supplier, {
        "supplier_id": "supplier_id",
        "supplier_name": "supplier_name",
        "contact_person": "contact_person",
        "phone": "phone",
        "email": "email",
        "address": "address",
        "city": "city",
        "registration_date": "registration_date",
    }),
    "customers": (Customer, {
        "customer_id": "customer_id",
        "customer_name": "customer_name",
        "email": "email",
        "phone": "phone",
        "address": "address",
        "city": "city",
        "customer_type": "customer_type",
    }),
    "employees": (Employee, {
        "Employee_ID": "employee_id",
        "First_Name": "first_name",
        "Last_Name": "last_name",
        "Gender": "gender",
        "Phone_Number": "phone_number",
        "Email_Address": "email_address",
        "Salary": "salary",
        "Joining_Date": "joining_date",
    }),
    "dairy-products": (DairyProduct, {
        "Product_ID": "product_id",
        "Product_Name": "product_name",
        "Category_ID": "category_id",
        "Supplier_ID": "supplier_id",
        "Purchase_Price": "purchase_price",
        "Selling_Price": "selling_price",
        "Quantity": "quantity",
        "Expiry_Date": "expiry_date",
    }),
    "purchase-items": (PurchaseItem, {
        "purchase_item_id": "purchase_item_id",
        "purchase_id": "purchase_id",
        "product_id": "product_id",
        "quantity": "quantity",
        "unit_cost": "unit_cost",
        "discount": "discount",
        "tax_amount": "tax_amount",
        "line_total": "line_total",
    }),
    "sales": (Sale, {
        "sale_id": "sale_id",
        "customer_id": "customer_id",
        "employee_id": "employee_id",
        "warehouse_id": "warehouse_id",
        "sale_date": "sale_date",
        "invoice_number": "invoice_number",
        "subtotal": "subtotal",
        "discount_amount": "discount_amount",
        "tax_amount": "tax_amount",
        "total_amount": "total_amount",
        "sale_status": "sale_status",
    }),
    "sale-items": (SaleItem, {
        "Sale_Item_ID": "sale_item_id",
        "Sales_ID": "sale_id",
        "Product_ID": "product_id",
        "Product_Name": "product_name",
        "Quantity": "quantity",
        "Unit_Price": "unit_price",
        "Discount": "discount",
        "Total_Amount": "total_amount",
    }),
    "payments": (Payment, {
        "Payment_ID": "payment_id",
        "Customer_id": "customer_id",
        "Payment_Date": "payment_date",
        "Payment_Amount": "payment_amount",
        "Payment_Method": "payment_method",
        "Payment_Status": "payment_status",
        "Transaction_ID": "transaction_id",
        "Remarks": "remarks",
    }),
    "warehouses": (Warehouse, {
        "WarehouseID": "warehouse_id",
        "WarehouseName": "warehouse_name",
        "Location": "location",
        "ManagerName": "manager_name",
        "ContactNumber": "contact_number",
        "Capacity": "capacity",
        "WarehouseStatus": "warehouse_status",
    }),
    "stock-transactions": (StockTransaction, {
        "TransactionID": "transaction_id",
        "ProductID": "product_id",
        "WarehouseID": "warehouse_id",
        "TransactionType": "transaction_type",
        "Quantity": "quantity",
        "TransactionDate": "transaction_date",
        "Remarks": "remarks",
    }),
}


class ImportValidationError(Exception):
    def __init__(self, response_body):
        self.response_body = response_body


def inventory_login_required(view):
    @wraps(view)
    def wrapped(request, *args, **kwargs):
        if not request.user.is_authenticated:
            return JsonResponse({"detail": "Authentication credentials were not provided."}, status=401)
        return view(request, *args, **kwargs)

    return wrapped


def _json_body(request):
    try:
        body = json.loads(request.body)
    except (json.JSONDecodeError, UnicodeDecodeError):
        return None, JsonResponse({"detail": "Request body must be valid JSON."}, status=400)
    if not isinstance(body, dict):
        return None, JsonResponse({"detail": "Request body must be a JSON object."}, status=400)
    return body, None


def _field_by_attname(model, attname):
    return next(field for field in model._meta.concrete_fields if field.attname == attname)


def _serialized(instance, fields):
    return {api_name: getattr(instance, attname) for api_name, attname in fields.items()}


def _validation_errors(error, model, fields):
    reverse = {}
    for api_name, attname in fields.items():
        field = _field_by_attname(model, attname)
        reverse[attname] = api_name
        reverse[field.name] = api_name
    if hasattr(error, "message_dict"):
        return {
            reverse.get(name, name): messages
            for name, messages in error.message_dict.items()
        }
    return {"detail": error.messages}


def _apply_payload(instance, body, fields, *, allow_auto_pk=False, updating=False):
    unknown = set(body) - set(fields)
    if unknown:
        return {"detail": "Unknown fields.", "fields": sorted(unknown)}

    errors = {}
    for api_name, raw_value in body.items():
        attname = fields[api_name]
        field = _field_by_attname(type(instance), attname)
        if field.primary_key:
            if field.auto_created and not allow_auto_pk:
                continue
            if instance.pk is not None and raw_value not in (None, "", instance.pk, str(instance.pk)):
                errors[api_name] = ["Primary keys cannot be changed."]
                continue
        if raw_value == "" and field.has_default():
            continue
        if raw_value == "" and field.null:
            raw_value = None
        if field.is_relation and raw_value is None and field.null:
            setattr(instance, attname, None)
            continue
        if (
            field.get_internal_type() == "DateTimeField"
            and isinstance(raw_value, str)
            and len(raw_value) == 10
        ):
            raw_value = f"{raw_value}T00:00:00Z"
        validation_field = field.target_field if field.is_relation else field
        try:
            setattr(instance, attname, validation_field.clean(raw_value, instance))
        except ValidationError as error:
            errors[api_name] = error.messages

    if errors:
        return errors

    try:
        instance.full_clean(exclude=[instance._meta.pk.name] if updating else None)
    except ValidationError as error:
        return _validation_errors(error, type(instance), fields)
    return None


def _resource_or_404(slug):
    return RESOURCES.get(slug)


@inventory_login_required
@require_http_methods(["GET", "POST"])
def resource_collection(request, slug):
    resource = _resource_or_404(slug)
    if resource is None:
        return JsonResponse({"detail": "Unknown inventory resource."}, status=404)
    model, fields = resource

    if request.method == "GET":
        queryset = model.objects.all()
        search = request.GET.get("search", "").strip()
        if search:
            search_query = Q()
            for api_name, attname in fields.items():
                field = _field_by_attname(model, attname)
                if field.get_internal_type() in ("CharField", "TextField", "EmailField"):
                    search_query |= Q(**{f"{attname}__icontains": search})
            if search_query:
                queryset = queryset.filter(search_query)
        return JsonResponse(
            [_serialized(row, fields) for row in queryset],
            encoder=DjangoJSONEncoder,
            safe=False,
        )

    body, error_response = _json_body(request)
    if error_response:
        return error_response
    instance = model()
    errors = _apply_payload(instance, body, fields)
    if errors:
        return JsonResponse(errors, status=400)
    try:
        instance.save()
    except IntegrityError:
        return JsonResponse({"detail": "A record with the supplied identifier already exists."}, status=409)
    return JsonResponse(_serialized(instance, fields), encoder=DjangoJSONEncoder, status=201)


@inventory_login_required
@require_http_methods(["GET", "PUT", "PATCH", "DELETE"])
def resource_detail(request, slug, pk):
    resource = _resource_or_404(slug)
    if resource is None:
        return JsonResponse({"detail": "Unknown inventory resource."}, status=404)
    model, fields = resource
    try:
        instance = model.objects.get(pk=pk)
    except (model.DoesNotExist, ValueError):
        return JsonResponse({"detail": "Record not found."}, status=404)

    if request.method == "GET":
        return JsonResponse(_serialized(instance, fields), encoder=DjangoJSONEncoder)
    if request.method == "DELETE":
        try:
            instance.delete()
        except IntegrityError:
            return JsonResponse(
                {"detail": "This record is referenced by other inventory records and cannot be deleted."},
                status=409,
            )
        return JsonResponse({"deleted": True})

    body, error_response = _json_body(request)
    if error_response:
        return error_response
    if request.method == "PUT":
        instance = model(pk=instance.pk)
    errors = _apply_payload(
        instance,
        body,
        fields,
        updating=True,
    )
    if errors:
        return JsonResponse(errors, status=400)
    try:
        instance.save()
    except IntegrityError:
        return JsonResponse({"detail": "The update conflicts with an existing record."}, status=409)
    return JsonResponse(_serialized(instance, fields), encoder=DjangoJSONEncoder)


@inventory_login_required
@require_http_methods(["GET"])
def dashboard_summary(request):
    products = Product.objects.all()
    quantities = products.aggregate(stock=Sum("quantity"))
    today = timezone.localdate()
    inventory_value = sum(
        (row.price or 0) * (row.quantity or 0)
        for row in products.only("price", "quantity")
    )
    return JsonResponse({
        "inventory_value": inventory_value,
        "units_in_stock": quantities["stock"] or 0,
        "low_stock_count": products.filter(quantity__lt=15).count(),
        "sales_total": Sale.objects.filter(
            sale_date__year=today.year,
            sale_date__month=today.month,
        ).aggregate(total=Sum("total_amount"))["total"] or 0,
        "product_count": products.count(),
        "category_count": Category.objects.count(),
    }, encoder=DjangoJSONEncoder)


@inventory_login_required
@require_http_methods(["POST"])
def import_demo_data(request):
    body, error_response = _json_body(request)
    if error_response:
        return error_response
    datasets = body.get("datasets")
    if not isinstance(datasets, dict) or set(datasets) - set(RESOURCES):
        return JsonResponse({"detail": "datasets must map inventory resource names to record arrays."}, status=400)
    if any(not isinstance(entries, list) for entries in datasets.values()):
        return JsonResponse({"detail": "Each inventory resource must contain an array of records."}, status=400)

    try:
        with transaction.atomic():
            if any(model.objects.exists() for model, _ in RESOURCES.values()):
                return JsonResponse(
                    {"detail": "Import is only available when the inventory database is empty."},
                    status=409,
                )
            imported = {}
            for slug in (
                "categories", "suppliers", "customers", "employees", "warehouses",
                "products", "dairy-products", "purchase-items", "sales", "sale-items",
                "payments", "stock-transactions",
            ):
                entries = datasets.get(slug, [])
                model, fields = RESOURCES[slug]
                imported[slug] = 0
                for index, payload in enumerate(entries):
                    if not isinstance(payload, dict):
                        raise ImportValidationError(
                            {"datasets": {slug: {str(index): ["Each record must be an object."]}}}
                        )
                    instance = model()
                    errors = _apply_payload(instance, payload, fields, allow_auto_pk=True)
                    if errors:
                        raise ImportValidationError({"datasets": {slug: {str(index): errors}}})
                    instance.save()
                    imported[slug] += 1
    except ImportValidationError as error:
        return JsonResponse(error.response_body, status=400)
    except IntegrityError:
        return JsonResponse(
            {"detail": "The saved demo records conflict with the current database schema."},
            status=409,
        )
    return JsonResponse({"imported": imported}, status=201)
