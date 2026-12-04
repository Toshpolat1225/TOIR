import unittest

from app.schemas.asset_catalogs import AssetCatalogWrite


class LocaleParsingTests(unittest.TestCase):
    def test_asset_catalog_requires_only_russian_name(self):
        payload = AssetCatalogWrite(
            code="locomotive",
            names={"ru": "Локомотив"},
        )
        self.assertEqual(payload.names, {"ru": "Локомотив"})

        with self.assertRaises(ValueError):
            AssetCatalogWrite(
                code="locomotive",
                names={"uz-Latn": "Lokomotiv", "ru": "Локомотив"},
            )


if __name__ == "__main__":
    unittest.main()
