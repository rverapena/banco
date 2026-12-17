#!/usr/bin/env bash
# =============================================================================
# PROYECTO: rvera-507123
# DATASET: Finan
# SCRIPT: deploy_bigquery.sh
# DESCRIPCIÓN: Despliegue automatizado de tablas, vistas, datos y procedimientos
# =============================================================================

set -e

PROJECT_ID="rvera-507123"
DATASET_ID="Finan"
LOCATION="southamerica-west1"
DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" >/dev/null 2>&1 && pwd)"

echo "=========================================================="
echo "Iniciando persistencia canónica en BigQuery"
echo "Proyecto GCP : $PROJECT_ID"
echo "Dataset      : $DATASET_ID"
echo "Región       : $LOCATION"
echo "=========================================================="

# 1. Crear dataset si no existe
echo "==> [1/4] Creando / verificando schema $PROJECT_ID:$DATASET_ID..."
bq --location=$LOCATION mk --dataset --if_not_exists $PROJECT_ID:$DATASET_ID || true

# 2. Tablas canónicas DDL
echo "==> [2/4] Creando tablas canónicas (01_ddl_canonical_tables.sql)..."
bq query --project_id=$PROJECT_ID --use_legacy_sql=false < "$DIR/01_ddl_canonical_tables.sql"

# 3. Vistas analíticas
echo "==> [3/4] Creando vistas analíticas (02_views_analytics.sql)..."
bq query --project_id=$PROJECT_ID --use_legacy_sql=false < "$DIR/02_views_analytics.sql"

# 4. Procedimientos almacenados
echo "==> [4/4] Creando procedimientos MERGE y snapshots (04_procedures_and_merge.sql)..."
bq query --project_id=$PROJECT_ID --use_legacy_sql=false < "$DIR/04_procedures_and_merge.sql"

# 5. Carga de datos existentes (seed data)
echo "==> [Opcional] Para cargar los datos existentes en la aplicación ejecuta:"
echo "    bq query --project_id=$PROJECT_ID --use_legacy_sql=false < $DIR/03_seed_data.sql"
echo "=========================================================="
echo "¡Despliegue finalizado con éxito en $PROJECT_ID.$DATASET_ID!"
