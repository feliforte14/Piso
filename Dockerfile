FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /src
COPY pom.xml .
RUN mvn -q -B dependency:go-offline
COPY src src
RUN mvn -q -B package

FROM quay.io/wildfly/wildfly:42.0.1.Final-jdk21
COPY --from=build /src/target/driver/postgresql.jar /tmp/postgresql.jar
COPY wildfly/configurar.cli /tmp/configurar.cli
RUN PISO_DRIVER=/tmp/postgresql.jar /opt/jboss/wildfly/bin/jboss-cli.sh --file=/tmp/configurar.cli \
 && rm -rf /opt/jboss/wildfly/standalone/configuration/standalone_xml_history
COPY --from=build /src/target/ROOT.war /opt/jboss/wildfly/standalone/deployments/
EXPOSE 8080
CMD ["/opt/jboss/wildfly/bin/standalone.sh", "-c", "standalone-full.xml", "-b", "0.0.0.0"]
