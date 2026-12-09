from django.urls import path

from . import views

urlpatterns = [
    path(
        "teacher-presentations/",
        views.TeacherPresentationListCreateView.as_view(),
        name="teacher-presentations",
    ),
    path(
        "teacher-presentations/<uuid:pk>/",
        views.TeacherPresentationDetailView.as_view(),
        name="teacher-presentation",
    ),
    path(
        "teacher-presentations/<uuid:pk>/upload-init/",
        views.UploadInitView.as_view(),
        name="teacher-presentation-upload-init",
    ),
    path(
        "teacher-presentations/<uuid:pk>/upload-complete/",
        views.UploadCompleteView.as_view(),
        name="teacher-presentation-upload-complete",
    ),
    path(
        "teacher-presentations/<uuid:pk>/upload-abort/",
        views.UploadAbortView.as_view(),
        name="teacher-presentation-upload-abort",
    ),
    path(
        "teacher-presentations/<uuid:pk>/upload/",
        views.UploadFileView.as_view(),
        name="teacher-presentation-upload",
    ),
]
