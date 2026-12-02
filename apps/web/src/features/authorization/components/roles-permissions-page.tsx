import { ROLE_PERMISSIONS, WORKSPACE_PERMISSIONS, WORKSPACE_ROLES } from "@orbitcrm/contracts";
import {
  Badge,
  Card,
  CardContent,
  PageHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@orbitcrm/ui";

export function RolesPermissionsPage() {
  return (
    <>
      <PageHeader
        description="Fixed system roles and the permissions granted to each. Custom roles are not supported."
        eyebrow="Workspace"
        title="Roles & permissions"
      />
      <Card className="mt-6">
        <CardContent className="p-5">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Permission</TableHead>
                {WORKSPACE_ROLES.map((role) => (
                  <TableHead key={role}>{role.toLowerCase()}</TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {WORKSPACE_PERMISSIONS.map((permission) => (
                <TableRow key={permission}>
                  <TableCell className="font-medium">{permission}</TableCell>
                  {WORKSPACE_ROLES.map((role) => (
                    <TableCell key={role}>
                      {ROLE_PERMISSIONS[role].includes(permission) ? (
                        <Badge variant="success">Yes</Badge>
                      ) : (
                        <Badge variant="neutral">No</Badge>
                      )}
                    </TableCell>
                  ))}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </>
  );
}
