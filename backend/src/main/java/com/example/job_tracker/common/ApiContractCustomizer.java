package com.example.job_tracker.common;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import org.jspecify.annotations.Nullable;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springframework.stereotype.Component;

/**
 * Makes the OpenAPI contract match what the API really sends and accepts, so that generated client types are exact:
 * <ul>
 *   <li>Responses: Jackson always writes every component of a response record (null values included), so every
 *   property of a response-only schema is required. Which values can be null is declared on the record
 *   components with {@code @Schema(nullable = true)}.</li>
 *   <li>Requests: optional properties may be omitted or sent as null.</li>
 * </ul>
 * Schemas used in both request and response bodies keep their properties optional.
 */
@Component
public class ApiContractCustomizer implements OpenApiCustomizer {

    private static final String REF_PREFIX = "#/components/schemas/";

    @Override
    public void customise(OpenAPI openApi) {
        if (openApi.getComponents() == null || openApi.getComponents().getSchemas() == null
                || openApi.getPaths() == null) {
            return;
        }
        Map<String, Schema> schemas = openApi.getComponents().getSchemas();
        Set<String> responseSchemas = new HashSet<>();
        Set<String> requestSchemas = new HashSet<>();

        openApi.getPaths().values().forEach(path -> path.readOperations().forEach(operation -> {
            collectRequestSchemas(operation, schemas, requestSchemas);
            collectResponseSchemas(operation, schemas, responseSchemas);
        }));

        responseSchemas.stream()
                .filter(name -> !requestSchemas.contains(name))
                .map(schemas::get)
                .filter(schema -> schema != null && schema.getProperties() != null)
                .forEach(schema -> schema.setRequired(new ArrayList<>(schema.getProperties().keySet())));

        // Optional request properties may also be sent as null (Jackson accepts it for every non-primitive)
        requestSchemas.stream()
                .map(schemas::get)
                .filter(schema -> schema != null && schema.getProperties() != null)
                .forEach(ApiContractCustomizer::allowNullForOptionalProperties);

        schemas.values().stream()
                .filter(schema -> schema.getProperties() != null)
                .forEach(ApiContractCustomizer::normalizeNullableProperties);
    }

    private static void allowNullForOptionalProperties(Schema<?> schema) {
        List<String> required = schema.getRequired() == null ? List.of() : schema.getRequired();
        schema.getProperties().forEach((name, property) -> {
            boolean typed = property.getTypes() != null || property.get$ref() != null;
            if (!required.contains(name) && typed && !isNullable(property)) {
                property.addType("null");
            }
        });
    }

    /**
     * {@code @Schema(nullable = true)} in OpenAPI 3.1 adds "null" to the property's types, which needs two fixes:
     * next to a $ref it would mean "only null", so it becomes anyOf [$ref, null]; on an enum, null is also
     * added to the allowed values.
     */
    @SuppressWarnings({"rawtypes", "unchecked"})
    private static void normalizeNullableProperties(Schema<?> schema) {
        Map<String, Schema> properties = (Map) schema.getProperties();
        properties.replaceAll((_, property) -> {
            if (!isNullable(property)) {
                return property;
            }
            if (property.get$ref() != null) {
                Schema nullable = new Schema<>();
                nullable.setAnyOf(List.of(new Schema<>().$ref(property.get$ref()), nullSchema()));
                nullable.setDescription(property.getDescription());
                return nullable;
            }
            if (property.getEnum() != null && !property.getEnum().contains(null)) {
                property.getEnum().add(null);
            }
            return property;
        });
    }

    private static boolean isNullable(Schema<?> property) {
        return property.getTypes() != null && property.getTypes().contains("null");
    }

    private static Schema<?> nullSchema() {
        Schema<?> schema = new Schema<>();
        schema.addType("null");
        return schema;
    }

    private static void collectRequestSchemas(Operation operation, Map<String, Schema> schemas, Set<String> found) {
        if (operation.getRequestBody() != null) {
            collectFromContent(operation.getRequestBody().getContent(), schemas, found);
        }
    }

    private static void collectResponseSchemas(Operation operation, Map<String, Schema> schemas, Set<String> found) {
        if (operation.getResponses() != null) {
            operation.getResponses().values()
                    .forEach(response -> collectFromContent(response.getContent(), schemas, found));
        }
    }

    private static void collectFromContent(@Nullable Content content, Map<String, Schema> schemas, Set<String> found) {
        if (content != null) {
            content.values().forEach(mediaType -> collect(mediaType.getSchema(), schemas, found));
        }
    }

    // Walks a schema and every schema it references, recording the names of the referenced component schemas
    private static void collect(@Nullable Schema<?> schema, Map<String, Schema> schemas, Set<String> found) {
        if (schema == null) {
            return;
        }
        String ref = schema.get$ref();
        if (ref != null && ref.startsWith(REF_PREFIX)) {
            String name = ref.substring(REF_PREFIX.length());
            if (found.add(name)) {
                collect(schemas.get(name), schemas, found);
            }
            return;
        }
        if (schema.getProperties() != null) {
            schema.getProperties().values().forEach(property -> collect(property, schemas, found));
        }
        collect(schema.getItems(), schemas, found);
        if (schema.getAdditionalProperties() instanceof Schema<?> additional) {
            collect(additional, schemas, found);
        }
        for (List<Schema> composed : List.of(nullToEmpty(schema.getAllOf()), nullToEmpty(schema.getAnyOf()),
                nullToEmpty(schema.getOneOf()))) {
            composed.forEach(part -> collect(part, schemas, found));
        }
    }

    private static List<Schema> nullToEmpty(@Nullable List<Schema> list) {
        return list == null ? List.of() : list;
    }
}
