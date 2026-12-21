from django.shortcuts import render

def home(request):
    context = {
        "brand_name": "StockMate",
        "contact_email": "hello@example.com",
    }
    return render(request, "index.html", context)
