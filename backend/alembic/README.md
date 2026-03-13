# Database Migrations Guide

This directory contains Alembic migrations for the AI News Platform database schema.

## Overview

Alembic is a database migration tool for SQLAlchemy. It allows you to:
- Version control your database schema
- Create reproducible schema changes
- Migrate forward and backward through schema versions
- Generate migration files automatically

## Quick Start

### Apply Migrations

To apply all pending migrations to your database:

```bash
cd /path/to/NEWSAPP
alembic upgrade head
```

### View Migration Status

To see which migrations have been applied:

```bash
alembic current
```

To see the history of applied migrations:

```bash
alembic history
```

### Create a New Migration

#### Automatic Migration (Recommended)

When you modify `backend/models/schemas.py`, generate a migration automatically:

```bash
alembic revision --autogenerate -m "Add new field to users table"
```

This examines your models and creates a migration file with the necessary changes.

**Important:** Always review the auto-generated migration for accuracy before applying it.

#### Manual Migration

If you need to create a migration manually:

```bash
alembic revision -m "Custom migration description"
```

Then edit the generated file in `backend/alembic/versions/` to add your custom SQL.

### Apply a Specific Migration

To apply migrations up to a specific revision:

```bash
alembic upgrade <revision_id>
```

Example:
```bash
alembic upgrade 002_add_user_preferences
```

### Rollback Migrations

To rollback the last migration:

```bash
alembic downgrade -1
```

To rollback to a specific revision:

```bash
alembic downgrade <revision_id>
```

To rollback all migrations:

```bash
alembic downgrade base
```

## Migration Files

Migration files are located in `backend/alembic/versions/` and follow the naming pattern:
```
<revision_id>_<description>.py
```

Each migration file contains:
- `upgrade()` function: Schema changes to apply
- `downgrade()` function: Schema changes to undo
- Metadata: revision ID, parent revision, etc.

## Best Practices

1. **Always review auto-generated migrations** - They're usually correct but may need tweaks
2. **Test migrations locally** - Run on a test database before production
3. **One concern per migration** - Keep each migration focused on a single schema change
4. **Write meaningful descriptions** - Use clear, descriptive names for migration files
5. **Never edit applied migrations** - Create a new migration if you need to change something
6. **Keep models and migrations in sync** - Apply migrations before using new model fields

## Working with the Current Setup

### Initial Schema

The initial migration (`001_initial.py`) creates:
- `users` table - User accounts and authentication
- `articles` table - News articles from ingestion
- `saved_articles` table - Join table for user-saved articles relationship

### Adding a New Table

1. Create a new model in `backend/models/schemas.py`:

```python
class MyNewModel(Base):
    __tablename__ = "my_new_table"
    # ... columns
```

2. Generate the migration:

```bash
alembic revision --autogenerate -m "Add my_new_table"
```

3. Review and apply:

```bash
alembic upgrade head
```

### Adding a Column to Existing Table

1. Add the column to the model in `backend/models/schemas.py`
2. Generate the migration:

```bash
alembic revision --autogenerate -m "Add new_column to articles"
```

3. Review and apply:

```bash
alembic upgrade head
```

## Troubleshooting

### "No changes detected"

If you modify a model but Alembic doesn't detect it:
- Ensure the model is imported in `backend/alembic/env.py`
- Check the model definition for syntax errors
- Try manually creating the migration: `alembic revision -m "description"`

### Migration Conflicts

If merging branches causes migration conflicts:
1. Don't edit already-applied migrations manually
2. Create a new migration that applies any missing changes
3. Coordinate with team members on migration ordering

### Rolling Back Production

To safely rollback in production:
1. Create a new migration with the downgrade logic
2. Test thoroughly on a staging environment
3. Apply carefully with backups in place

## Environment Variables

Alembic reads database configuration from:
- `.env` file (via `backend/core/config.py`)
- Environment variable: `DATABASE_URL`

Ensure your `.env` file is configured before running migrations.
