from django.urls import path
from . import views
from . import inventory_views

urlpatterns = [
    path('csrf/', views.get_csrf_token, name='get_csrf_token'),
    path('me/', views.check_auth, name='check_auth'),
    path('login/', views.email_login, name='email_login'),
    path('google/', views.google_login, name='google_login'),
    path('logout/', views.user_logout, name='user_logout'),
    path('inventory/dashboard/', inventory_views.dashboard_summary, name='inventory_dashboard'),
    path('inventory/import-demo/', inventory_views.import_demo_data, name='inventory_import_demo'),
    path('inventory/<slug:slug>/', inventory_views.resource_collection, name='inventory_collection'),
    path('inventory/<slug:slug>/<int:pk>/', inventory_views.resource_detail, name='inventory_detail'),
]