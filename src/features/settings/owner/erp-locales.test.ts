import { describe, expect, it } from "bun:test";
import { LOCALES } from "@/lib/i18n/locales";
import { isRecord } from "@/lib/queries/eden";

const keys = [
  "title",
  "readOnly",
  "accessHint",
  "testHint",
  "newConnection",
  "name",
  "provider",
  "endpoint",
  "database",
  "host",
  "hostHint",
  "companies",
  "companiesHint",
  "limit",
  "enabled",
  "allowWrites",
  "allowWritesHint",
  "models",
  "modelsHint",
  "credentials",
  "newCredential",
  "credentialName",
  "apiKey",
  "keyHint",
  "users",
  "usersHint",
  "removeCredential",
  "addCredential",
  "testCredential",
  "chooseCredential",
  "test",
  "removeConnection",
  "defaultConnection",
  "noDefault",
  "empty",
  "addConnection",
  "saved",
  "testing",
  "testSuccess",
  "testFailed",
  "odooUser",
  "companiesInvalid",
  "modelsInvalid",
  "limitInvalid",
  "keyRequired",
  "destinationChanged",
  "connectionRequired",
  "defaultInvalid",
  "schemaInvalid",
  "mappingInvalid",
  "accessDenied",
  "requestFailed",
  "invalidResponse",
  "usersFailed",
];

describe("ERP locale completeness", () => {
  for (const locale of LOCALES) {
    it(`provides meaningful ERP settings and Silkode copy in ${locale}`, async () => {
      const bundle: unknown = await Bun.file(
        new URL(`../../../../locales/${locale}.json`, import.meta.url),
      ).json();
      if (
        !isRecord(bundle) ||
        !isRecord(bundle.settings) ||
        !isRecord(bundle.settings.erp) ||
        !isRecord(bundle.chat)
      )
        throw new Error(`ERP copy missing: ${locale}`);
      expect(Object.keys(bundle.settings.erp).sort()).toEqual([...keys].sort());
      for (const key of keys) expect(bundle.settings.erp[key]).toBeString();
      for (const key of ["toolSilkode", "toolSilkodePlain", "toolSilkodeStatus"])
        expect(bundle.chat[key]).toBeString();
      if (locale !== "en") {
        const english: unknown = await Bun.file(
          new URL("../../../../locales/en.json", import.meta.url),
        ).json();
        if (!isRecord(english) || !isRecord(english.settings) || !isRecord(english.settings.erp))
          throw new Error("Missing English ERP copy");
        for (const key of [
          "accessHint",
          "testHint",
          "keyRequired",
          "saved",
          "destinationChanged",
          "readOnly",
        ])
          expect(bundle.settings.erp[key]).not.toBe(english.settings.erp[key]);
      }
    });
  }
});
