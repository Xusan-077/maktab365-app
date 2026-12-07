from django.urls import path

from . import deck_views as views

# Ochiq: `/api/v1/decks/…`
public_urlpatterns = [
    path("decks/", views.DeckCatalogView.as_view(), name="decks"),
    path("decks/facets/", views.DeckFacetsView.as_view(), name="decks-facets"),
    path("decks/<uuid:pk>/", views.DeckDetailView.as_view(), name="deck"),
]

# Admin: `/api/v1/admin/decks/…`
admin_urlpatterns = [
    path("decks/", views.DeckAdminListView.as_view(), name="admin-decks"),
    path("decks/validate/", views.DeckValidateView.as_view(), name="admin-decks-validate"),
    path("deck-templates/", views.PptxTemplateListView.as_view(), name="admin-deck-templates"),
    path(
        "deck-templates/sample/",
        views.PptxTemplateSampleView.as_view(),
        name="admin-deck-templates-sample",
    ),
    path(
        "deck-templates/<uuid:pk>/",
        views.PptxTemplateDetailView.as_view(),
        name="admin-deck-template",
    ),
    path("decks/<uuid:pk>/render/", views.DeckRenderView.as_view(), name="admin-deck-render"),
    path("decks/<uuid:pk>/", views.DeckAdminDetailView.as_view(), name="admin-deck"),
    path("decks/<uuid:pk>/publish/", views.DeckPublishView.as_view(), name="admin-deck-publish"),
    path(
        "decks/<uuid:pk>/unpublish/",
        views.DeckUnpublishView.as_view(),
        name="admin-deck-unpublish",
    ),
    path(
        "decks/<uuid:pk>/pdf/upload-init/",
        views.DeckPdfUploadInitView.as_view(),
        name="admin-deck-pdf-upload-init",
    ),
    path(
        "decks/<uuid:pk>/pdf/upload-complete/",
        views.DeckPdfUploadCompleteView.as_view(),
        name="admin-deck-pdf-upload-complete",
    ),
    path(
        "decks/<uuid:pk>/pdf/upload-abort/",
        views.DeckPdfUploadAbortView.as_view(),
        name="admin-deck-pdf-upload-abort",
    ),
    path(
        "decks/<uuid:pk>/pdf/upload/",
        views.DeckPdfUploadView.as_view(),
        name="admin-deck-pdf-upload",
    ),
    path(
        "decks/<uuid:pk>/page-cover/",
        views.DeckPageCoverView.as_view(),
        name="admin-deck-page-cover",
    ),
]
