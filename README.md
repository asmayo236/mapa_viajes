# Mapa de viajes

Aplicación web estática para marcar países visitados o ciudades de España (capitales de provincia), con mapa interactivo y estadísticas.

## Publicar en GitHub Pages (sin instalar GitHub Desktop)

1. Crea un repositorio nuevo en GitHub (vacío).
2. Conecta este proyecto con tu repo remoto:

```bash
git remote add origin https://github.com/TU_USUARIO/TU_REPO.git
```

3. Sube el contenido:

```bash
git push -u origin work:main
```

4. En GitHub, entra en **Settings → Pages** y verifica que la fuente sea **GitHub Actions**.

Con este repo ya viene incluido el workflow `.github/workflows/pages.yml`, así que cada push a `main` publicará automáticamente la web.
