import io

import pytest
from django.core.files.uploadedfile import SimpleUploadedFile
from pypdf import PdfWriter
from rest_framework.test import APIClient

from apps.accounts.models import User
from apps.core.tests.passwords import TEST_PASSWORD
from apps.presentations.models import Presentation
from apps.teacher_presentations.models import TeacherPresentation

pytestmark = pytest.mark.django_db
URL = "/api/v1/teacher-presentations/"


def client_as(role, email):
    client = APIClient()
    user = User.objects.create_user(email=email, password=TEST_PASSWORD)
    user.role = role
    user.save()
    client.force_authenticate(user)
    return client


def pdf_bytes(pages=3):
    writer = PdfWriter()
    for _ in range(pages):
        writer.add_blank_page(width=200, height=200)
    buffer = io.BytesIO()
    writer.write(buffer)
    return buffer.getvalue()


def pdf_file(name="slaydlar.pdf", data=None):
    return SimpleUploadedFile(name, data or pdf_bytes(), content_type="application/pdf")


@pytest.fixture
def teacher():
    return client_as("teacher", "t1@example.com")


@pytest.fixture
def other():
    return client_as("teacher", "t2@example.com")


def test_roles(teacher):
    assert APIClient().get(URL).status_code in (401, 403)
    student = client_as("student", "s@example.com")
    assert student.get(URL).status_code == 403
    assert student.post(URL, {"title": "x"}, format="json").status_code == 403
    assert teacher.get(URL).status_code == 200


def test_create_upload_view_delete(teacher):
    created = teacher.post(URL, {"title": "Tarix 7-sinf"}, format="json")
    assert created.status_code == 201
    assert created.data["pdf_url"] is None and created.data["page_count"] == 0
    pk = created.data["id"]

    plan = teacher.post(
        f"{URL}{pk}/upload-init/",
        {"filename": "a.pdf", "size": 1000, "content_type": "application/pdf"},
        format="json",
    )
    assert plan.status_code == 200 and plan.data["mode"] == "proxy"

    uploaded = teacher.post(f"{URL}{pk}/upload/", {"file": pdf_file()}, format="multipart")
    assert uploaded.status_code == 200, uploaded.data
    assert uploaded.data["page_count"] == 3
    assert uploaded.data["pdf_url"]

    listing = teacher.get(URL).data
    assert [(i["id"], i["page_count"]) for i in listing] == [(pk, 3)]
    assert teacher.patch(f"{URL}{pk}/", {"title": "Yangi"}, format="json").data["title"] == "Yangi"
    assert teacher.delete(f"{URL}{pk}/").status_code == 204
    assert teacher.get(f"{URL}{pk}/").status_code == 404


def test_rejects_bad_files(teacher):
    pk = teacher.post(URL, {"title": "T"}, format="json").data["id"]
    fake = SimpleUploadedFile("a.pdf", b"not a pdf", content_type="application/pdf")
    assert teacher.post(f"{URL}{pk}/upload/", {"file": fake}, format="multipart").status_code == 415
    bad_ext = SimpleUploadedFile("a.pptx", pdf_bytes(), content_type="application/pdf")
    assert (
        teacher.post(f"{URL}{pk}/upload/", {"file": bad_ext}, format="multipart").status_code == 415
    )
    broken = SimpleUploadedFile("a.pdf", b"%PDF-1.4 broken", content_type="application/pdf")
    assert (
        teacher.post(f"{URL}{pk}/upload/", {"file": broken}, format="multipart").status_code == 400
    )
    assert TeacherPresentation.objects.get(pk=pk).pdf_file.name == ""


def test_isolation(teacher, other):
    pk = teacher.post(URL, {"title": "Mening"}, format="json").data["id"]
    teacher.post(f"{URL}{pk}/upload/", {"file": pdf_file()}, format="multipart")
    assert other.get(URL).data == []
    assert other.get(f"{URL}{pk}/").status_code == 404
    assert other.patch(f"{URL}{pk}/", {"title": "x"}, format="json").status_code == 404
    assert other.delete(f"{URL}{pk}/").status_code == 404
    assert (
        other.post(f"{URL}{pk}/upload/", {"file": pdf_file()}, format="multipart").status_code
        == 404
    )
    init = {"filename": "a.pdf", "size": 10, "content_type": "application/pdf"}
    assert other.post(f"{URL}{pk}/upload-init/", init, format="json").status_code == 404
    assert TeacherPresentation.objects.filter(pk=pk).exists()


def test_not_in_admin_or_public_catalog(teacher):
    pk = teacher.post(URL, {"title": "Maxfiy"}, format="json").data["id"]
    teacher.post(f"{URL}{pk}/upload/", {"file": pdf_file()}, format="multipart")
    assert Presentation.objects.count() == 0
    public = APIClient().get("/api/v1/presentations/").data
    assert public["results"] == [] if isinstance(public, dict) else public == []
