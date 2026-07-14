from django.urls import path
from trips.api import api

urlpatterns = [path("api/", api.urls)]
