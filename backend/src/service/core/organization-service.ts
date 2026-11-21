import type {
  ListOrganizationsOptions,
  OrganizationDao,
  OrganizationPage,
} from "../../dao/core/organization-dao.ts";

export interface OrganizationService {
  list(options?: ListOrganizationsOptions): OrganizationPage;
}

export class DefaultOrganizationService implements OrganizationService {
  private readonly organizationDao: OrganizationDao;

  constructor(organizationDao: OrganizationDao) {
    this.organizationDao = organizationDao;
  }

  list(options?: ListOrganizationsOptions): OrganizationPage {
    return this.organizationDao.list(options);
  }
}
