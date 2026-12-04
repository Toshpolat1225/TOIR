from app.services.users import admin_grant_allowed


def test_only_an_admin_can_grant_the_admin_role():
    assert admin_grant_allowed("operator", "admin", "admin")
    assert not admin_grant_allowed("operator", "admin", "management")
    assert not admin_grant_allowed("operator", "admin", None)


def test_other_changes_do_not_depend_on_the_actor():
    assert admin_grant_allowed("operator", "master", "management")
    assert admin_grant_allowed("admin", "admin", None)  # an admin saving their own unchanged role
