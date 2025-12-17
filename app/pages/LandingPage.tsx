"use client";

import React, { useContext } from "react";
import { RouterContext } from "@/app/components/contexts/RouterContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowRight, Zap, Brain, Lock, Globe } from "lucide-react";
import { useLocalization, SUPPORTED_LANGUAGES } from "@/app/components/contexts/LocalizationContext";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

/**
 * LandingPage - Uses Elysia's CSS variable system
 * Applied to: landing, auth, and all custom components
 */
export default function LandingPage() {
  const { changePage } = useContext(RouterContext);
  const { t, prefs, setPrefs } = useLocalization();


  return (
    <div className="min-h-screen bg-background text-primary fade-in flex flex-col">
      {/* Navigation */}
      <nav className="flex items-center justify-between px-6 py-4 border-b border-border bg-background_alt">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-full bg-gradient-to-br from-accent to-highlight flex items-center justify-center">
            <span className="text-background font-bold text-sm">E</span>
          </div>
          <span className="text-xl font-bold text-primary">Elysia</span>
        </div>
        <div className="flex items-center gap-2">
          {/* Language switcher */}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-secondary hover:text-primary hover:bg-foreground_alt gap-1.5"
              >
                <Globe className="h-4 w-4" />
                <span className="text-xs font-medium uppercase">{prefs.language}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="bg-background border-border min-w-[140px]">
              {SUPPORTED_LANGUAGES.map((lang) => (
                <DropdownMenuItem
                  key={lang.value}
                  onClick={() => setPrefs({ language: lang.value })}
                  className={`text-sm cursor-pointer ${
                    lang.value === prefs.language
                      ? "text-accent font-medium"
                      : "text-primary"
                  }`}
                >
                  <span className="mr-2 text-secondary text-xs uppercase">{lang.value}</span>
                  {lang.nativeLabel}
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>

          <Button
            variant="outline"
            onClick={() => changePage("login")}
            className="border-border text-primary hover:bg-foreground_alt"
          >
            {t("landing.signIn")}
          </Button>
          <Button
            onClick={() => changePage("login")}
            className="bg-accent hover:bg-highlight text-background"
          >
            {t("landing.getStarted")}
            <ArrowRight className="ml-2 h-4 w-4" />
          </Button>
        </div>
      </nav>

      {/* Hero Section */}
      <div className="flex flex-col items-center justify-center min-h-screen px-4 py-20">
        <div className="text-center max-w-3xl mb-12 fade-in">
          <div className="inline-block mb-4 px-3 py-1 rounded-full border border-accent/50 bg-background_accent/50">
            <span className="text-accent text-sm font-medium">{t("landing.tagline")}</span>
          </div>
          <h1 className="text-5xl font-bold text-primary mb-4">
            {t("landing.hero")}
          </h1>
          <p className="text-xl text-secondary mb-4">
            {t("landing.heroDesc")}
          </p>
          <p className="text-sm text-secondary/80 mb-8">
            {t("landing.heroSubDesc")}
          </p>
          <div className="flex gap-4 justify-center flex-wrap">
            <Button
              size="lg"
              className="bg-accent hover:bg-highlight text-background"
              onClick={() => changePage("login")}
            >
              {t("landing.tryFree")}
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-border text-primary hover:bg-foreground_alt"
              onClick={() => window.open("https://t.me/gingerale0x?text=Hi%2C%20I%20have%20a%20question%20about%20Elysia", "_blank")}
            >
              {t("landing.contactSales")}
            </Button>
          </div>
        </div>

        {/* Technical Differentiators */}
        <div className="mt-20 max-w-4xl fade-in">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
            <div className="p-6 rounded-lg border border-border bg-background_alt/50">
              <div className="text-2xl font-bold text-accent mb-2">100%</div>
              <p className="text-secondary text-sm">{t("landing.dataPrivacy")}</p>
            </div>
            <div className="p-6 rounded-lg border border-border bg-background_alt/50">
              <div className="text-2xl font-bold text-highlight mb-2">∞</div>
              <p className="text-secondary text-sm">{t("landing.scalability")}</p>
            </div>
            <div className="p-6 rounded-lg border border-border bg-background_alt/50">
              <div className="text-2xl font-bold text-alt_color_b mb-2">Granular</div>
              <p className="text-secondary text-sm">{t("landing.rbac")}</p>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-4xl mt-16 fade-in">
          <Card className="bg-foreground border-border hover:border-accent transition-colors">
            <CardHeader>
              <div className="w-10 h-10 rounded-lg bg-background_accent flex items-center justify-center mb-3">
                <Lock className="h-6 w-6 text-accent" />
              </div>
              <CardTitle className="text-primary">{t("landing.localFirstTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-secondary">
                {t("landing.localFirstDesc")}
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="bg-foreground border-border hover:border-highlight transition-colors">
            <CardHeader>
              <div className="w-10 h-10 rounded-lg bg-background_accent flex items-center justify-center mb-3">
                <Brain className="h-6 w-6 text-highlight" />
              </div>
              <CardTitle className="text-primary">{t("landing.personalAgentsTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-secondary">
                {t("landing.personalAgentsDesc")}
              </CardDescription>
            </CardContent>
          </Card>

          <Card className="bg-foreground border-border hover:border-alt_color_b transition-colors">
            <CardHeader>
              <div className="w-10 h-10 rounded-lg bg-background_accent flex items-center justify-center mb-3">
                <Zap className="h-6 w-6 text-alt_color_b" />
              </div>
              <CardTitle className="text-primary">{t("landing.enterpriseRBACTitle")}</CardTitle>
            </CardHeader>
            <CardContent>
              <CardDescription className="text-secondary">
                {t("landing.enterpriseRBACDesc")}
              </CardDescription>
            </CardContent>
          </Card>
        </div>

        {/* Use Cases Section */}
        <div className="mt-24 max-w-4xl fade-in">
          <div className="text-center mb-12">
            <h2 className="text-3xl font-bold text-primary mb-4">{t("landing.perfectFor")}</h2>
            <p className="text-secondary">{t("landing.perfectForDesc")}</p>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <Card className="bg-foreground border-border">
              <CardHeader>
                <CardTitle className="text-lg text-primary">{t("landing.enterprisesTitle")}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-secondary">
                  {t("landing.enterprisesDesc")}
                </CardDescription>
              </CardContent>
            </Card>

            <Card className="bg-foreground border-border">
              <CardHeader>
                <CardTitle className="text-lg text-primary">{t("landing.whitelabelTitle")}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-secondary">
                  {t("landing.whitelabelDesc")}
                </CardDescription>
              </CardContent>
            </Card>

            <Card className="bg-foreground border-border">
              <CardHeader>
                <CardTitle className="text-lg text-primary">{t("landing.privacyTeamsTitle")}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-secondary">
                  {t("landing.privacyTeamsDesc")}
                </CardDescription>
              </CardContent>
            </Card>

            <Card className="bg-foreground border-border">
              <CardHeader>
                <CardTitle className="text-lg text-primary">{t("landing.developersTitle")}</CardTitle>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-secondary">
                  {t("landing.developersDesc")}
                </CardDescription>
              </CardContent>
            </Card>
          </div>
        </div>

        {/* CTA Section */}
        <div className="mt-24 text-center fade-in">
          <div className="mb-8 max-w-2xl mx-auto">
            <h2 className="text-3xl font-bold text-primary mb-3">{t("landing.ctaTitle")}</h2>
            <p className="text-secondary mb-6">
              {t("landing.ctaDesc")}
            </p>
          </div>
          <div className="flex gap-4 justify-center flex-wrap">
            <Button
              size="lg"
              className="bg-accent hover:bg-highlight text-background"
              onClick={() => changePage("login")}
            >
              {t("landing.startTrial")}
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
            <Button
              size="lg"
              variant="outline"
              className="border-border text-primary hover:bg-foreground_alt"
              onClick={() => window.open("https://t.me/gingerale0x?text=Hi%2C%20I%20want%20to%20learn%20about%20whitelabel%20options%20for%20Elysia", "_blank")}
            >
              {t("landing.exploreWhitelabel")}
              <ArrowRight className="ml-2 h-5 w-5" />
            </Button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="border-t border-border px-6 py-8 fade-in bg-background_alt mt-auto">
        <div className="max-w-4xl mx-auto flex flex-col md:flex-row items-center justify-between">
          <p className="text-secondary text-sm">
            {t("landing.copyright")}
          </p>
          <div className="flex gap-6 mt-4 md:mt-0">
            <a href="#" className="text-secondary hover:text-primary text-sm transition-colors">
              {t("landing.privacy")}
            </a>
            <a href="#" className="text-secondary hover:text-primary text-sm transition-colors">
              {t("landing.terms")}
            </a>
            <a href="#" className="text-secondary hover:text-primary text-sm transition-colors">
              {t("landing.contact")}
            </a>
          </div>
        </div>
      </footer>
    </div>
  );
}

