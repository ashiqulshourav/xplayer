export class MigrationError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = new.target.name;
  }
}

export class MigrationDiscoveryError extends MigrationError {}
export class MigrationChecksumError extends MigrationError {}
export class MigrationOrderError extends MigrationError {}
export class MigrationExecutionError extends MigrationError {}
export class MigrationRollbackError extends MigrationError {}
